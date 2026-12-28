import { Hono } from "hono";
import type { Catalogue } from "../data/schema";
import { bundled } from "../src/lib/catalogue-core";
import { indexCatalogue, reach } from "../src/lib/reach";
import { decodeSelection, encodeSelection } from "../src/lib/state";
import { todayISO } from "../src/lib/money";
import { renderCard } from "./og/render";
import { summarise } from "./og/summary";
import { DEFAULT_DAILY_CALLS, DEFAULT_MODEL } from "./refresh/ai";
import { claimsByUrl, claimsOf } from "./refresh/claims";
import { attention, notes, type Attention } from "./refresh/health";
import { runRefresh, type RefreshEnv } from "./refresh/run";
import { DEFAULT_VERIFY_MODEL } from "./refresh/verify";
import { basisOf, emptyState, LIVE_KEY, loadState, type LiveMeta } from "./refresh/state";
import { isEvent, type Metrics } from "./metrics";
import { SECURITY_HEADERS } from "./headers";
import { LINK_HEADER } from "./agents/discovery";
import { markdownPage, planMarkdown, registerAgentRoutes, serviceMarkdown, compareMarkdown } from "./agents/routes";
import { wantsMarkdown } from "./agents/text";
import { breadcrumbs, comparePage, noSuchPage, planPage, plansPage, servicePage, siteFacts, type Written } from "./pages";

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
  /** The second model. It must agree before the first model's change goes live. */
  AI_VERIFY_MODEL?: string;
  AI_DAILY_CALLS?: string;
  /** Source pages read per cron run. */
  SOURCE_BATCH?: string;
  /** Optional secret: lets the refresh job open GitHub issues. */
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  /** Anonymous daily counts for the success metrics. */
  METRICS?: DurableObjectNamespace<Metrics>;
}

export const app = new Hono<{ Bindings: Env }>({ strict: false });

app.use("*", async (c, next) => {
  await next();
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    // The policy is for pages; the other headers suit every response.
    if (name === "content-security-policy" && !(c.res.headers.get("content-type") ?? "").includes("text/html")) continue;
    c.res.headers.set(name, value);
  }
});

const BASIS = basisOf(bundled);

/**
 * Which catalogue is being served, and why. "bundled" means the copy in git:
 * true when it was committed, but without anything the refresh job has since
 * corrected or taken down. /api/health and /status say so, so it never
 * happens unseen.
 */
export type Serving = { catalogue: Catalogue; from: "live" | "bundled"; why: string };

export async function serving(env: Env): Promise<Serving> {
  if (!env.FRESHNESS) return { catalogue: bundled, from: "bundled", why: "no store bound (a preview build)" };
  try {
    const { value: live, metadata } = await env.FRESHNESS.getWithMetadata<Catalogue, LiveMeta>(LIVE_KEY, {
      type: "json",
      cacheTtl: 300,
    });
    if (!live) return { catalogue: bundled, from: "bundled", why: "the refresh job has not published yet" };
    // A copy built from older bundled data, or under older rules, would undo
    // this deploy's changes: serve the bundled data until the job rebuilds it.
    if (metadata?.basis !== BASIS) return { catalogue: bundled, from: "bundled", why: "waiting for the refresh job to rebuild after a deploy" };
    if (live.version === 1 && Array.isArray(live.edges)) return { catalogue: live, from: "live", why: "" };
    return { catalogue: bundled, from: "bundled", why: "the stored copy is not a catalogue" };
  } catch {
    return { catalogue: bundled, from: "bundled", why: "the store could not be read" };
  }
}

/** The catalogue the refresh job last published, or the bundled one before its first run. */
export async function liveCatalogue(env: Env): Promise<Catalogue> {
  return (await serving(env)).catalogue;
}

/**
 * Is the site looking after itself? `attention` lists what a person has to
 * do; when it is empty there is nothing. A daily check in GitHub reads this.
 */
app.get("/api/health", async (c) => {
  const s = await serving(c.env);
  const base = { catalogue: s.catalogue.updatedAt, serving: s.from, ...(s.why ? { why: s.why } : {}) };
  // A preview build has no store and no job: nothing to watch.
  if (!c.env.FRESHNESS) return c.json({ ok: true, ...base, attention: [] });
  const now = new Date();
  const state = await loadState(c.env.FRESHNESS).catch(() => null);
  const needs: Attention[] = state ? attention(state, s.catalogue, s, now) : [{ code: "store", detail: "The refresh job's record could not be read." }];
  c.header("cache-control", "no-store");
  return c.json({
    ok: needs.length === 0,
    ...base,
    lastRunAt: state?.lastRunAt ?? null,
    publishedDay: state?.publishedDay || null,
    attention: needs,
    ...(state ? { notes: notes(state, now) } : {}),
  });
});

app.get("/api/catalogue", async (c) => {
  const s = await serving(c.env);
  c.header("cache-control", "public, max-age=300");
  // Public data with no cookie behind it: an agent running in a browser may read it too.
  c.header("access-control-allow-origin", "*");
  // Lets the sync job tell whether this copy was built from the data it has.
  if (s.from === "live") c.header("x-catalogue-basis", BASIS);
  return c.json(s.catalogue);
});

/** Did the page itself send this request? Browsers say so; scripts elsewhere cannot fake it from a page. */
function sameOrigin(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = req.headers.get("origin");
  try {
    return !!origin && new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

/** One anonymous event: adds one to today's count. Nothing about the visitor is read or kept. */
app.post("/api/event", async (c) => {
  const event = c.req.query("e") ?? "";
  if (!isEvent(event) || !c.env.METRICS || !sameOrigin(c.req.raw)) return c.body(null, 204);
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
  const [served, state, counts] = await Promise.all([
    serving(c.env),
    // A store that cannot be read still gets a status page, with nothing checked.
    c.env.FRESHNESS ? loadState(c.env.FRESHNESS).catch(() => emptyState()) : emptyState(),
    metrics(c.env),
  ]);
  const catalogue = served.catalogue;
  // Report on every page the bundled or live catalogue cites, so retired claims stay visible.
  const byUrl = claimsByUrl([...claimsOf(bundled), ...claimsOf(catalogue)]);
  const today = todayISO();
  // A page that moved is listed once, at the address it is read at now.
  const movedFrom = new Set(Object.keys(state.moved ?? {}));
  const sources = [...byUrl].filter(([url]) => !movedFrom.has(url)).map(([url, list]) => {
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
      // What the job read on the page nearest to each missing quote.
      near: Object.fromEntries(keys.filter((k) => state.claims[k]?.missingSince && state.claims[k]?.near).map((k) => [k, state.claims[k]!.near!])),
    };
  });
  c.header("cache-control", "public, max-age=60");
  return c.json({
    generatedAt: new Date().toISOString(),
    catalogueUpdatedAt: catalogue.updatedAt,
    serving: served.from,
    servingWhy: served.why,
    model: c.env.AI_MODEL ?? DEFAULT_MODEL,
    reviewer: c.env.AI_VERIFY_MODEL ?? DEFAULT_VERIFY_MODEL,
    attention: c.env.FRESHNESS ? attention(state, catalogue, served, new Date()) : [],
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
/**
 * The three pages below also come as Markdown, for a reader that asks for it
 * (Accept: text/markdown): the app draws nothing without a script, so an AI
 * agent gets the same catalogue in words. A cache must keep the two apart.
 */
const negotiated = { ...htmlHeaders, vary: "Accept" };

app.get("/", async (c) => {
  if (wantsMarkdown(c.req.header("accept"))) return markdownPage("home", await liveCatalogue(c.env), new URL(c.req.url).origin);
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  // Tells an agent where the machine-readable descriptions are (worker/agents).
  const page = html.replace("</head>", () => `${siteFacts(new URL(c.req.url).origin)}</head>`);
  return new Response(injectCatalogue(page, catalogue), { headers: { ...negotiated, link: LINK_HEADER } });
});

/** The two tools. Same page as /, which picks the tool from the path. */
app.get("/check", async (c) => {
  if (wantsMarkdown(c.req.header("accept"))) return markdownPage("check", await liveCatalogue(c.env), new URL(c.req.url).origin);
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const page = rewriteMeta(html, {
    title: "See what you get free · unbundle",
    ogTitle: "See what you already get free",
    description: "Tap the UK plans you pay for. See every subscription they already include, and where you pay twice.",
    image: new URL("/og-default.png", c.req.url).toString(),
    canonical: new URL("/check", c.req.url).toString(),
  });
  return new Response(injectCatalogue(page, catalogue), { headers: negotiated });
});

app.get("/mix", async (c) => {
  if (wantsMarkdown(c.req.header("accept"))) return markdownPage("mix", await liveCatalogue(c.env), new URL(c.req.url).origin);
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const page = rewriteMeta(html, {
    title: "Find the cheapest mix · unbundle",
    ogTitle: "Find the cheapest mix of UK subscriptions",
    description: "List the subscriptions you want. unbundle finds the cheapest set of plans that covers all of them.",
    image: new URL("/og-default.png", c.req.url).toString(),
    canonical: new URL("/mix", c.req.url).toString(),
  });
  return new Response(injectCatalogue(page, catalogue), { headers: negotiated });
});

/** A page written out in full: the shell, with the page's own header and words already inside. */
export function fillPage(html: string, page: Written, origin: string): string {
  const filled = rewriteMeta(withoutHeaders(html), {
    title: page.title,
    ogTitle: page.title.replace(/ · unbundle$/, ""),
    description: page.description,
    image: `${origin}${page.image}`,
    ...(page.canonical ? { canonical: `${origin}${page.canonical}` } : {}),
  })
    .replace("</head>", () => `${page.canonical ? "" : '<meta name="robots" content="noindex" />'}${breadcrumbs(page.crumbs, origin)}</head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${page.body}</div>`)
    // Everything on these pages can be read without a script.
    .replace(/<noscript>[\s\S]*?<\/noscript>\s*/, "");
  return page.canonical ? filled : filled.replace(/\s*<link rel="canonical"[^>]*>/, "");
}

/** What each plan includes: the index, and a page for every plan in the live catalogue. */
app.get("/plans", async (c) => {
  const { origin } = new URL(c.req.url);
  if (wantsMarkdown(c.req.header("accept"))) return markdownPage("plans", await liveCatalogue(c.env), origin);
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const page = plansPage(indexCatalogue(catalogue), todayISO());
  return new Response(injectCatalogue(fillPage(html, page, origin), catalogue), { headers: negotiated });
});

app.get("/plans/:id", async (c) => {
  const { origin } = new URL(c.req.url);
  const id = c.req.param("id");
  if (wantsMarkdown(c.req.header("accept"))) return planMarkdown(id, await liveCatalogue(c.env), origin);
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const page = planPage(indexCatalogue(catalogue), id, todayISO());
  return new Response(injectCatalogue(fillPage(html, page, origin), catalogue), { status: page.status, headers: negotiated });
});

/** Every plan that includes one subscription. */
app.get("/with/:id", async (c) => {
  const { origin } = new URL(c.req.url);
  const id = c.req.param("id");
  if (wantsMarkdown(c.req.header("accept"))) return serviceMarkdown(id, await liveCatalogue(c.env), origin);
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const page = servicePage(indexCatalogue(catalogue), id, todayISO());
  return new Response(injectCatalogue(fillPage(html, page, origin), catalogue), { status: page.status, headers: negotiated });
});

/** Two plans side by side. */
app.get("/compare/:pair", async (c) => {
  const { origin } = new URL(c.req.url);
  const pair = c.req.param("pair");
  if (wantsMarkdown(c.req.header("accept"))) return compareMarkdown(pair, await liveCatalogue(c.env), origin);
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const page = comparePage(indexCatalogue(catalogue), pair, todayISO());
  return new Response(injectCatalogue(fillPage(html, page, origin), catalogue), { status: page.status, headers: negotiated });
});

app.get("/status", async (c) => {
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const page = rewriteMeta(html, {
    title: "Data freshness · unbundle",
    ogTitle: "Data freshness",
    description: "Every source page, when it was last read, and what changed.",
    image: new URL("/og-default.png", c.req.url).toString(),
  })
    // A log for whoever wants to check the data, not an answer to a search.
    .replace(/\s*<link rel="canonical"[^>]*>/, "")
    .replace("</head>", () => '<meta name="robots" content="noindex" /></head>');
  return new Response(injectCatalogue(withoutGraphHeader(page), catalogue), { headers: htmlHeaders });
});

/** The status page has its own heading: drop the graph page's static header so nothing shifts. */
export function withoutGraphHeader(html: string): string {
  return html.replace(/<header class="top" id="top">[\s\S]*?<\/header>/, "").replace('<div class="page" id="page">', '<div id="page">');
}

/** The plan pages carry their own header, inside the page. */
export function withoutHeaders(html: string): string {
  return withoutGraphHeader(html).replace(/<header class="home-top" id="home-top">[\s\S]*?<\/header>\s*/, "");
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
 * The preview image for a share link, drawn once and kept in the edge cache.
 * It is never written to KV: the store's daily writes belong to the refresh
 * job, and a flood of made-up share links must not be able to use them up.
 * The cache key is the selection in its one canonical form (known ids only,
 * sorted) plus the catalogue date, so a changed perk redraws it.
 */
app.get("/og/:file", async (c) => {
  const file = c.req.param("file");
  const state = file.endsWith(".png") ? file.slice(0, -4) : "";
  const decoded = decodeSelection(state);
  if (!decoded) return c.redirect("/og-default.png", 302);
  const catalogue = await liveCatalogue(c.env);
  const ix = indexCatalogue(catalogue);
  const known = (id: string) => ix.plans.has(id) || ix.perks.has(id);
  const selection = { ...decoded, paid: decoded.paid.filter(known), annual: decoded.annual.filter(known) };
  if (selection.paid.length === 0) return c.redirect("/og-default.png", 302);

  const headers = { "content-type": "image/png", "cache-control": "public, max-age=86400" };
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const key = new Request(new URL(`/og-cache/${catalogue.updatedAt}/${encodeSelection(selection)}.png`, c.req.url));
  const cached = await cache?.match(key).catch(() => undefined);
  if (cached) return cached;
  const png = await renderCard(summarise(reach(ix, selection, todayISO())).card);
  const store = cache ? cache.put(key, new Response(png, { headers })).catch(() => undefined) : Promise.resolve();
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
        // A function, so a "$" in a plan's name is never read as a pattern.
        (_all, open: string, close: string) => `${open}${escapeHtml(value)}${close}`,
      );
  return [
    (h: string) => h.replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(meta.title)}</title>`),
    set("name", "description", meta.description),
    set("property", "og:title", meta.ogTitle),
    set("property", "og:description", meta.description),
    set("property", "og:image", meta.image),
    (h: string) =>
      meta.canonical
        ? h.replace(/(<link rel="canonical" href=")[^"]*(")/, (_all, open: string, close: string) => `${open}${escapeHtml(meta.canonical!)}${close}`)
        : h,
  ].reduce((h, f) => f(h), html);
}

/** What AI agents read: robots.txt, llms.txt, search, the API catalog and the MCP endpoint. */
registerAgentRoutes(app, liveCatalogue);

/** Paths a program asks for, which want a short answer rather than a page. */
const FOR_PROGRAMS = /^\/(api|og|mcp|\.well-known)(\/|$)/;

app.notFound(async (c) => {
  const { origin, pathname } = new URL(c.req.url);
  const reader = c.req.method === "GET" && (c.req.header("accept") ?? "").includes("text/html");
  if (!reader || FOR_PROGRAMS.test(pathname)) return c.json({ error: "not found" }, 404);
  const [html, catalogue] = await Promise.all([appPage(c), liveCatalogue(c.env)]);
  const page = fillPage(html, noSuchPage(indexCatalogue(catalogue)), origin);
  return new Response(injectCatalogue(page, catalogue), { status: 404, headers: htmlHeaders });
});

const HOME = "unbundle.uk";
/**
 * The site has one address. www and plain http lead to it for good, so a
 * search engine never keeps two copies. Previews and local builds are left be.
 */
export function movedTo(url: URL): string | null {
  if (url.hostname !== HOME && url.hostname !== `www.${HOME}`) return null;
  if (url.hostname === HOME && url.protocol === "https:") return null;
  return `https://${HOME}${url.pathname}${url.search}`;
}

export function refreshEnv(env: Env & { FRESHNESS: KVNamespace }): RefreshEnv {
  return { ...env, AI: env.AI as unknown as RefreshEnv["AI"] };
}

export default {
  fetch(request, env, ctx) {
    const to = movedTo(new URL(request.url));
    // 308 keeps a POST a POST: an agent calling /mcp at the old address still gets its answer.
    if (to) return new Response(null, { status: 308, headers: { location: to, "cache-control": "public, max-age=3600" } });
    return app.fetch(request, env, ctx);
  },
  async scheduled(_event, env, ctx) {
    // Only production has the store (and the schedule); nothing to refresh without it.
    if (!env.FRESHNESS) return;
    ctx.waitUntil(
      runRefresh(refreshEnv({ ...env, FRESHNESS: env.FRESHNESS }), bundled).then((run) => {
        if (!run.valid) console.error("refresh: the rebuilt catalogue failed validation and was not published");
      }),
    );
  },
} satisfies ExportedHandler<Env>;
