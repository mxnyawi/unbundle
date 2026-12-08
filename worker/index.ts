import { Hono } from "hono";
import { catalogue, ix } from "../src/lib/catalogue";
import { reach } from "../src/lib/reach";
import { decodeSelection } from "../src/lib/state";
import { formatPence, todayISO } from "../src/lib/money";
import { checkSource, sourcesOf, type SourceRecord } from "./sources";
import { openReviewIssue } from "./github";

export interface Env {
  ASSETS: Fetcher;
  FRESHNESS: KVNamespace;
  /** Optional secret: lets the daily check open GitHub issues. */
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  /** Sources checked per cron run; keeps each run under the subrequest limit. */
  SOURCE_BATCH?: string;
}

const RECORDS_KEY = "records:v1";
const CURSOR_KEY = "cursor:v1";

export const app = new Hono<{ Bindings: Env }>();

app.get("/api/health", (c) => c.json({ ok: true, catalogue: catalogue.updatedAt }));

app.get("/api/catalogue", (c) => {
  c.header("cache-control", "public, max-age=300");
  return c.json(catalogue);
});

app.get("/api/status", async (c) => {
  const records = await loadRecords(c.env.FRESHNESS);
  const sources = sourcesOf(catalogue).map((s) => {
    const r = records[s.url];
    return {
      url: s.url,
      state: r?.state ?? "unchecked",
      lastFetchedAt: r?.lastFetchedAt ?? null,
      failures: r?.failures ?? 0,
      missingQuotes: r?.missingQuotes ?? [],
    };
  });
  c.header("cache-control", "public, max-age=60");
  return c.json({ generatedAt: new Date().toISOString(), sources });
});

/**
 * Shared links: serve the app with a title and description that describe the
 * sender's graph. Selections only ever travel in the URL; nothing is stored.
 */
app.get("/s/:state", async (c) => {
  const page = await c.env.ASSETS.fetch(new URL("/", c.req.url));
  const selection = decodeSelection(c.req.param("state"));
  if (!selection) return page;
  const result = reach(ix, selection, todayISO());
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
  const html = rewriteMeta(await page.text(), {
    title: `${title} · unbundle`,
    ogTitle: title,
    description,
    image: new URL("/og-default.png", c.req.url).toString(),
  });
  return c.html(html);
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

async function loadRecords(kv: KVNamespace): Promise<Record<string, SourceRecord>> {
  return ((await kv.get(RECORDS_KEY, "json")) as Record<string, SourceRecord> | null) ?? {};
}

/** One batch of the daily check. Rotates through every source across runs. */
export async function runFreshnessCheck(env: Env, now = new Date(), fetcher: typeof fetch = fetch) {
  const sources = sourcesOf(catalogue);
  if (sources.length === 0) return { checked: 0 };
  const batch = Math.max(1, Number(env.SOURCE_BATCH ?? 40));
  const cursor = Number((await env.FRESHNESS.get(CURSOR_KEY)) ?? 0) % sources.length;
  const slice = Array.from({ length: Math.min(batch, sources.length) }, (_, i) => sources[(cursor + i) % sources.length]!);
  const records = await loadRecords(env.FRESHNESS);
  const stamp = now.toISOString();

  for (const source of slice) {
    const next = await checkSource(source, records[source.url] ?? null, stamp, fetcher);
    if (next.state === "quote-missing" && !next.issueOpened && env.GITHUB_TOKEN && env.GITHUB_REPO) {
      const edges = catalogue.edges.filter((e) => e.sourceUrl === source.url).map(({ from, to }) => ({ from, to }));
      next.issueOpened = await openReviewIssue(env.GITHUB_TOKEN, env.GITHUB_REPO, next, edges, fetcher);
    }
    records[source.url] = next;
  }

  // Forget sources no longer in the catalogue.
  const live = new Set(sources.map((s) => s.url));
  for (const url of Object.keys(records)) if (!live.has(url)) delete records[url];

  await env.FRESHNESS.put(RECORDS_KEY, JSON.stringify(records));
  await env.FRESHNESS.put(CURSOR_KEY, String((cursor + slice.length) % sources.length));
  return { checked: slice.length };
}

export default {
  fetch: app.fetch,
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(runFreshnessCheck(env).then(() => undefined));
  },
} satisfies ExportedHandler<Env>;
