import { Hono } from "hono";
import type { Catalogue } from "../data/schema";
import { bundled } from "../src/lib/catalogue-core";
import { indexCatalogue, reach } from "../src/lib/reach";
import { decodeSelection } from "../src/lib/state";
import { formatPence, todayISO } from "../src/lib/money";
import { DEFAULT_DAILY_CALLS, DEFAULT_MODEL } from "./refresh/ai";
import { claimsByUrl, claimsOf } from "./refresh/claims";
import { runRefresh, type RefreshEnv } from "./refresh/run";
import { LIVE_KEY, loadState } from "./refresh/state";

export interface Env {
  ASSETS: Fetcher;
  FRESHNESS: KVNamespace;
  /** Workers AI: reads PDFs and suggests new wording when a quote disappears. */
  AI?: Ai;
  AI_MODEL?: string;
  AI_DAILY_CALLS?: string;
  /** Source pages read per cron run. */
  SOURCE_BATCH?: string;
  /** Optional secret: lets the refresh job open GitHub issues. */
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
}

export const app = new Hono<{ Bindings: Env }>();

/** The catalogue the refresh job last published, or the bundled one before its first run. */
export async function liveCatalogue(env: Env): Promise<Catalogue> {
  try {
    const live = (await env.FRESHNESS.get(LIVE_KEY, { type: "json", cacheTtl: 300 })) as Catalogue | null;
    if (live?.version === 1 && Array.isArray(live.edges)) return live;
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

app.get("/api/status", async (c) => {
  const [catalogue, state] = await Promise.all([liveCatalogue(c.env), loadState(c.env.FRESHNESS)]);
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

app.get("/status", async (c) => {
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const page = rewriteMeta(html, {
    title: "Data freshness · unbundle",
    ogTitle: "Data freshness",
    description: "Every source page, when it was last read, and what changed.",
    image: new URL("/og-default.png", c.req.url).toString(),
  });
  return new Response(injectCatalogue(page, catalogue), { headers: htmlHeaders });
});

/**
 * Shared links: serve the app with a title and description that describe the
 * sender's graph. Selections only ever travel in the URL; nothing is stored.
 */
app.get("/s/:state", async (c) => {
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const selection = decodeSelection(c.req.param("state"));
  if (!selection) return new Response(injectCatalogue(html, catalogue), { headers: htmlHeaders });
  const result = reach(indexCatalogue(catalogue), selection, todayISO());
  const title =
    result.saving > 0
      ? `${formatPence(result.saving)} a month, paid twice`
      : result.includedValue > 0
        ? `${formatPence(result.includedValue)} a month, already included`
        : `${result.includedCount} perks, already paid for`;
  const doubles = result.overlaps.slice(0, 3).map((n) => n.name);
  const description = doubles.length
    ? `Paying more than once for ${doubles.join(", ")}. Tap what you pay for to check yours.`
    : "Tap the UK plans you pay for. See every subscription they already include.";
  const page = rewriteMeta(html, {
    title: `${title} · unbundle`,
    ogTitle: title,
    description,
    image: new URL("/og-default.png", c.req.url).toString(),
  });
  return new Response(injectCatalogue(page, catalogue), { headers: htmlHeaders });
});

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Swap the page's title and preview tags. The page is our own index.html. */
export function rewriteMeta(
  html: string,
  meta: { title: string; ogTitle: string; description: string; image: string },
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
  ].reduce((h, f) => f(h), html);
}

app.notFound((c) => c.json({ error: "not found" }, 404));

export function refreshEnv(env: Env): RefreshEnv {
  return { ...env, AI: env.AI as unknown as RefreshEnv["AI"] };
}

export default {
  fetch: app.fetch,
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(runRefresh(refreshEnv(env), bundled).then(() => undefined));
  },
} satisfies ExportedHandler<Env>;
