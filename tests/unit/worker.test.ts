import { describe, expect, it } from "vitest";
import { app, runFreshnessCheck, type Env } from "../../worker/index";
import { encodeSelection } from "../../src/lib/state";

function memoryKV(): KVNamespace {
  const store = new Map<string, string>();
  return {
    async get(key: string, type?: string) {
      const v = store.get(key);
      if (v === undefined) return null;
      return type === "json" ? JSON.parse(v) : v;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    },
  } as unknown as KVNamespace;
}

const page = `<!doctype html><html><head><title>unbundle</title>
<meta name="description" content="x"><meta property="og:title" content="x">
<meta property="og:description" content="x"><meta property="og:image" content="/og-default.png"></head><body></body></html>`;

function env(): Env {
  return {
    ASSETS: { fetch: async () => new Response(page, { headers: { "content-type": "text/html" } }) } as unknown as Fetcher,
    FRESHNESS: memoryKV(),
  };
}

describe("worker", () => {
  it("answers health and catalogue", async () => {
    const e = env();
    expect((await app.request("/api/health", {}, e)).status).toBe(200);
    const cat = (await (await app.request("/api/catalogue", {}, e)).json()) as { edges: unknown[] };
    expect(cat.edges.length).toBeGreaterThan(0);
  });

  it("reports every source as unchecked before the first run", async () => {
    const res = await app.request("/api/status", {}, env());
    const body = (await res.json()) as { sources: { state: string }[] };
    expect(body.sources.length).toBeGreaterThan(0);
    expect(body.sources.every((s) => s.state === "unchecked")).toBe(true);
  });

  it("rotates through sources in batches and stores the result", async () => {
    const e = { ...env(), SOURCE_BATCH: "5" };
    const fetcher = (async () => new Response("<p>nothing</p>", { headers: { "content-type": "text/html" } })) as typeof fetch;
    const run = await runFreshnessCheck(e, new Date("2026-12-08T06:00:00Z"), fetcher);
    expect(run.checked).toBe(5);
    const body = (await (await app.request("/api/status", {}, e)).json()) as { sources: { state: string }[] };
    expect(body.sources.filter((s) => s.state === "quote-missing")).toHaveLength(5);
  });

  it("rewrites share-link previews without storing anything", async () => {
    const encoded = encodeSelection({ paid: ["sky-ultimate-tv", "netflix"], annual: [] });
    const res = await app.request(`/s/${encoded}`, {}, env());
    const html = await res.text();
    expect(html).toMatch(/<title>.*a month, paid twice · unbundle<\/title>/);
    expect(html).toContain("Netflix");
    expect(html).toMatch(/og:image" content="http:\/\/localhost\/og-default.png"/);
  });

  it("serves the plain app for a malformed share link", async () => {
    const ok = await app.request("/s/bm90LWpzb24", {}, env());
    expect(await ok.text()).toContain("<title>unbundle</title>");
  });
});
