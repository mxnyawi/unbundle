import { Hono } from "hono";
import type { Catalogue } from "../data/schema";
import { bundled } from "../src/lib/catalogue-core";
import { indexCatalogue, reach } from "../src/lib/reach";
import { decodeSelection } from "../src/lib/state";
import { todayISO } from "../src/lib/money";
import { renderCard } from "./og/render";
import { summarise } from "./og/summary";
import { DEFAULT_DAILY_CALLS, DEFAULT_MODEL } from "./refresh/ai";
import { claimsByUrl, claimsOf } from "./refresh/claims";
import { runRefresh, type RefreshEnv } from "./refresh/run";
import { basisOf, emptyState, LIVE_KEY, loadState, type LiveMeta } from "./refresh/state";
import { isEvent, type Metrics } from "./metrics";

export { Metrics } from "./metrics";

export interface Env {
  ASSETS: Fetcher;
  /**
   * Refresh state, the live catalogue and cached preview images. Absent in
   * Worker Previews, which then serve their branch's bundled catalogue and
   * never touch production data.
   */
  FRESHNESS?: KVNamespace;
  /** Workers AI: reads PDFs and suggests new wording when a quote disappears. */
  AI?: Ai;
  AI_MODEL?: string;
  AI_DAILY_CALLS?: string;
  /** Source pages read per cron run. */
  SOURCE_BATCH?: string;
  /** Optional secret: lets the refresh job open GitHub issues. */
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  /** Anonymous daily counts for the success metrics. */
  METRICS?: DurableObjectNamespace<Metrics>;
}

export const app = new Hono<{ Bindings: Env }>();

const BASIS = basisOf(bundled);

/** The catalogue the refresh job last published, or the bundled one before its first run. */
export async function liveCatalogue(env: Env): Promise<Catalogue> {
  if (!env.FRESHNESS) return bundled;
  try {
    const { value: live, metadata } = await env.FRESHNESS.getWithMetadata<Catalogue, LiveMeta>(LIVE_KEY, {
      type: "json",
      cacheTtl: 300,
    });
    // A copy built from older bundled data would undo this deploy's catalogue
    // changes, so serve the bundled data until the refresh job rebuilds it.
    if (metadata?.basis === BASIS && live?.version === 1 && Array.isArray(live.edges)) return live;
  } catch {
    // KV unavailable: the bundled data is still true, only possibly older.
  }
  return bundled;
}

app.get("/api/health", async (c) => c.json({ ok: true, catalogue: (await liveCatalogue(c.env)).updatedAt }));

app.get("/api/catalogue", async (c) => {
  c.header("cache-control", "public, max-age=300");
  return c.json(await liveCatalogue(c.env));
});

/** One anonymous event: adds one to today's count. Nothing about the visitor is read or kept. */
app.post("/api/event", async (c) => {
  const event = c.req.query("e") ?? "";
  if (!isEvent(event) || !c.env.METRICS) return c.body(null, 204);
  const stub = c.env.METRICS.get(c.env.METRICS.idFromName("global"));
  const add = stub.add(todayISO(), event).catch(() => undefined);
  try {
    c.executionCtx.waitUntil(add);
  } catch {
    await add;
  }
  return c.body(null, 204);
});

async function metrics(env: Env) {
  if (!env.METRICS) return null;
  const stub = env.METRICS.get(env.METRICS.idFromName("global"));
  const since = (days: number) => new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  try {
    const [week, eightWeeks] = await Promise.all([stub.totals(since(7)), stub.totals(since(56))]);
    return { week, eightWeeks };
  } catch {
    return null;
  }
}

app.get("/api/status", async (c) => {
  const [catalogue, state, counts] = await Promise.all([liveCatalogue(c.env), c.env.FRESHNESS ? loadState(c.env.FRESHNESS) : emptyState(), metrics(c.env)]);
  // Report on every page the bundled or live catalogue cites, so retired claims stay visible.
  const byUrl = claimsByUrl([...claimsOf(bundled), ...claimsOf(catalogue)]);
  const today = todayISO();
  const sources = [...byUrl].map(([url, list]) => {
    const keys = [...new Set(list.map((x) => x.key))];
    const s = state.sources[url];
    return {
      url,
      state: s?.state ?? "unchecked",
      lastFetchedAt: s?.lastFetchedAt ?? null,
      lastOkAt: s?.lastOkAt ?? null,
      failures: s?.failures ?? 0,
      reason: s?.reason ?? null,
      claims: keys.length,
      confirmedToday: keys.filter((k) => state.claims[k]?.confirmedAt === today).length,
      missing: keys.filter((k) => state.claims[k]?.missingSince),
    };
  });
  c.header("cache-control", "public, max-age=60");
  return c.json({
    generatedAt: new Date().toISOString(),
    catalogueUpdatedAt: catalogue.updatedAt,
    model: c.env.AI_MODEL ?? DEFAULT_MODEL,
    ai: { day: state.ai.day, calls: state.ai.calls, limit: Number(c.env.AI_DAILY_CALLS ?? DEFAULT_DAILY_CALLS) },
    sources,
    log: state.log.slice(0, 80),
    metrics: counts,
  });
});

/** Put the live catalogue into the page so the app draws today's data without another request. */
export function injectCatalogue(html: string, catalogue: Catalogue): string {
  const json = JSON.stringify(catalogue).replace(/</g, "\\u003c").replace(/[\u2028\u2029]/g, " ");
  return html.replace("</head>", () => `<script type="application/json" id="catalogue-data">${json}</script></head>`);
}

async function appPage(c: { env: Env; req: { url: string } }) {
  const res = await c.env.ASSETS.fetch(new URL("/", c.req.url));
  return res.text();
}

const htmlHeaders = { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60" };

app.get("/", async (c) => {
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  return new Response(injectCatalogue(html, catalogue), { headers: htmlHeaders });
});

/** The two tools. Same page as /, which picks the tool from the path. */
app.get("/check", async (c) => {
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const page = rewriteMeta(html, {
    title: "See what you get free · unbundle",
    ogTitle: "See what you already get free",
    description: "Tap the UK plans you pay for. See every subscription they already include, and where you pay twice.",
    image: new URL("/og-default.png", c.req.url).toString(),
    canonical: new URL("/check", c.req.url).toString(),
  });
  return new Response(injectCatalogue(page, catalogue), { headers: htmlHeaders });
});

app.get("/mix", async (c) => {
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const page = rewriteMeta(html, {
    title: "Find the cheapest mix · unbundle",
    ogTitle: "Find the cheapest mix of UK subscriptions",
    description: "List the subscriptions you want. unbundle finds the cheapest set of plans that covers all of them.",
    image: new URL("/og-default.png", c.req.url).toString(),
    canonical: new URL("/mix", c.req.url).toString(),
  });
  return new Response(injectCatalogue(page, catalogue), { headers: htmlHeaders });
});

app.get("/status", async (c) => {
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const page = rewriteMeta(html, {
    title: "Data freshness · unbundle",
    ogTitle: "Data freshness",
    description: "Every source page, when it was last read, and what changed.",
    image: new URL("/og-default.png", c.req.url).toString(),
  });
  return new Response(injectCatalogue(withoutGraphHeader(page), catalogue), { headers: htmlHeaders });
});

/** The status page has its own heading: drop the graph page's static header so nothing shifts. */
export function withoutGraphHeader(html: string): string {
  return html.replace(/<header class="top" id="top">[\s\S]*?<\/header>/, "").replace('<div class="page" id="page">', '<div id="page">');
}

/**
 * Shared links: serve the app with a title and description that describe the
 * sender's graph. Selections only ever travel in the URL; nothing is stored.
 */
app.get("/s/:state", async (c) => {
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const state = c.req.param("state");
  const selection = decodeSelection(state);
  if (!selection) return new Response(injectCatalogue(html, catalogue), { headers: htmlHeaders });
  const s = summarise(reach(indexCatalogue(catalogue), selection, todayISO()));
  const page = rewriteMeta(html, {
    title: `${s.title} · unbundle`,
    ogTitle: s.title,
    description: s.description,
    image: new URL(`/og/${state}.png`, c.req.url).toString(),
  });
  return new Response(injectCatalogue(page, catalogue), { headers: htmlHeaders });
});

/**
 * The preview image for a share link, drawn once and kept in KV. The key
 * includes the catalogue date, so a changed perk redraws it.
 */
app.get("/og/:file", async (c) => {
  const file = c.req.param("file");
  const state = file.endsWith(".png") ? file.slice(0, -4) : "";
  const selection = decodeSelection(state);
  if (!selection) return c.redirect("/og-default.png", 302);
  const catalogue = await liveCatalogue(c.env);
  const key = `og:v1:${catalogue.updatedAt}:${state}`;
  const headers = { "content-type": "image/png", "cache-control": "public, max-age=86400" };
  const kv = c.env.FRESHNESS;
  const cached = kv ? await kv.get(key, { type: "arrayBuffer", cacheTtl: 86_400 }).catch(() => null) : null;
  if (cached) return new Response(cached, { headers });
  const png = await renderCard(summarise(reach(indexCatalogue(catalogue), selection, todayISO())).card);
  const store = kv ? kv.put(key, png, { expirationTtl: 30 * 86_400 }).catch(() => undefined) : Promise.resolve();
  try {
    c.executionCtx.waitUntil(store);
  } catch {
    await store; // no execution context (tests)
  }
  return new Response(png, { headers });
});

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Swap the page's title and preview tags. The page is our own index.html. */
export function rewriteMeta(
  html: string,
  meta: { title: string; ogTitle: string; description: string; image: string; canonical?: string },
): string {
  const set = (attr: string, name: string, value: string) =>
    (h: string) =>
      h.replace(
        new RegExp(`(<meta ${attr}="${name.replace(/[:]/g, "\\$&")}" content=")[^"]*(")`),
        `$1${escapeHtml(value)}$2`,
      );
  return [
    (h: string) => h.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(meta.title)}</title>`),
    set("name", "description", meta.description),
    set("property", "og:title", meta.ogTitle),
    set("property", "og:description", meta.description),
    set("property", "og:image", meta.image),
    (h: string) =>
      meta.canonical
        ? h.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${escapeHtml(meta.canonical)}$2`)
        : h,
  ].reduce((h, f) => f(h), html);
}

app.notFound((c) => c.json({ error: "not found" }, 404));

export function refreshEnv(env: Env & { FRESHNESS: KVNamespace }): RefreshEnv {
  return { ...env, AI: env.AI as unknown as RefreshEnv["AI"] };
}

export default {
  fetch: app.fetch,
  async scheduled(_event, env, ctx) {
    // Only production has the store (and the schedule); nothing to refresh without it.
    if (!env.FRESHNESS) return;
    ctx.waitUntil(runRefresh(refreshEnv({ ...env, FRESHNESS: env.FRESHNESS }), bundled).then(() => undefined));
  },
} satisfies ExportedHandler<Env>;
