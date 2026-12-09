import { describe, expect, it } from "vitest";
import indexHtml from "../../index.html?raw";
import assetHeaders from "../../public/_headers?raw";
import { INLINE_SCRIPT_HASH } from "../../worker/headers";
import { app, refreshEnv, rewriteMeta, withoutGraphHeader, type Env } from "../../worker/index";
import { bundled } from "../../src/lib/catalogue-core";
import { runRefresh } from "../../worker/refresh/run";
import { basisOf, LIVE_KEY } from "../../worker/refresh/state";
import { encodeSelection } from "../../src/lib/state";

function memoryKV(): KVNamespace {
  const store = new Map<string, string>();
  const meta = new Map<string, unknown>();
  const read = (key: string, opts?: string | { type?: string }) => {
    const v = store.get(key);
    if (v === undefined) return null;
    const type = typeof opts === "string" ? opts : opts?.type;
    return type === "json" ? JSON.parse(v) : v;
  };
  return {
    async get(key: string, opts?: string | { type?: string }) {
      return read(key, opts);
    },
    async getWithMetadata(key: string, opts?: string | { type?: string }) {
      return { value: read(key, opts), metadata: meta.get(key) ?? null };
    },
    async put(key: string, value: string, opts?: { metadata?: unknown }) {
      store.set(key, value);
      meta.set(key, opts?.metadata ?? null);
    },
  } as unknown as KVNamespace;
}

const page = `<!doctype html><html><head><title>unbundle</title>
<meta name="description" content="x"><meta property="og:title" content="x">
<meta property="og:description" content="x"><meta property="og:image" content="/og-default.png"></head><body></body></html>`;

function env(): Env & { FRESHNESS: KVNamespace } {
  return {
    ASSETS: { fetch: async () => new Response(page, { headers: { "content-type": "text/html" } }) } as unknown as Fetcher,
    FRESHNESS: memoryKV(),
  };
}

describe("worker", () => {
  it("serves /status without the graph page's static header", () => {
    const html = indexHtml;
    expect(html).toContain("<h1>Already paid for.</h1>");
    const status = withoutGraphHeader(html);
    expect(status).not.toContain("Already paid for.");
    expect(status).not.toContain('class="page"');
    expect(status).toContain('<div id="root"></div>');
  });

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

  it("reads a batch of pages per run and reports what it saw", async () => {
    const e = { ...env(), SOURCE_BATCH: "5" };
    const fetcher = (async () => new Response("<p>nothing</p>", { headers: { "content-type": "text/html" } })) as typeof fetch;
    const run = await runRefresh(refreshEnv(e), bundled, new Date("2026-12-08T06:00:00Z"), fetcher);
    expect(run.checked).toHaveLength(5);
    const body = (await (await app.request("/api/status", {}, e)).json()) as { sources: { state: string }[]; log: unknown[] };
    expect(body.sources.filter((s) => s.state !== "unchecked")).toHaveLength(5);
    expect(body.sources.some((s) => s.state === "review")).toBe(true);
    expect(body.log.length).toBeGreaterThan(0);
  });

  it("serves the live catalogue inside the page and from the API", async () => {
    const e = env();
    const live = { ...bundled, updatedAt: "2026-12-09", edges: bundled.edges.slice(1) };
    await e.FRESHNESS.put(LIVE_KEY, JSON.stringify(live), { metadata: { basis: basisOf(bundled) } });
    const api = (await (await app.request("/api/catalogue", {}, e)).json()) as { updatedAt: string; edges: unknown[] };
    expect(api).toMatchObject({ updatedAt: "2026-12-09" });
    expect(api.edges).toHaveLength(bundled.edges.length - 1);
    const html = await (await app.request("/", {}, e)).text();
    const inline = html.match(/<script type="application\/json" id="catalogue-data">(.*?)<\/script>/)?.[1];
    expect(JSON.parse(inline!).updatedAt).toBe("2026-12-09");
    expect(inline).not.toContain("<");
  });

  it("runs in a Worker Preview with no KV store, on its bundled catalogue", async () => {
    const { FRESHNESS: _none, ...preview } = env();
    const api = (await (await app.request("/api/catalogue", {}, preview)).json()) as { edges: unknown[] };
    expect(api.edges).toHaveLength(bundled.edges.length);
    expect((await app.request("/api/status", {}, preview)).status).toBe(200);
    const encoded = encodeSelection({ paid: ["sky-ultimate-tv", "netflix"], annual: [] });
    const og = await app.request(`/og/${encoded}.png`, {}, preview);
    expect(og.headers.get("content-type")).toBe("image/png");
  });

  it("ignores a live catalogue built from older data than this deploy", async () => {
    const e = env();
    const stale = { ...bundled, updatedAt: "2026-12-09", edges: bundled.edges.slice(1) };
    await e.FRESHNESS.put(LIVE_KEY, JSON.stringify(stale), { metadata: { basis: "older" } });
    const api = (await (await app.request("/api/catalogue", {}, e)).json()) as { edges: unknown[] };
    expect(api.edges).toHaveLength(bundled.edges.length);
    // The next refresh run rebuilds it from this deploy's data, the same day.
    const fetcher = (async () => new Response("<p>nothing</p>", { headers: { "content-type": "text/html" } })) as typeof fetch;
    const run = await runRefresh(refreshEnv({ ...e, SOURCE_BATCH: "1" }), bundled, new Date("2026-12-08T06:00:00Z"), fetcher);
    expect(run.published).toBe(true);
    const meta = await e.FRESHNESS.getWithMetadata(LIVE_KEY);
    expect(meta.metadata).toEqual({ basis: basisOf(bundled) });
  });

  it("rewrites share-link previews without storing anything", async () => {
    const encoded = encodeSelection({ paid: ["sky-ultimate-tv", "netflix"], annual: [] });
    const res = await app.request(`/s/${encoded}`, {}, env());
    const html = await res.text();
    expect(html).toMatch(/<title>.*a month, paid twice · unbundle<\/title>/);
    expect(html).toContain("Netflix");
    expect(html).toContain(`og:image" content="http://localhost/og/${encoded}.png"`);
  });

  it("draws a preview image for a share link and keeps it", async () => {
    const e = env();
    const encoded = encodeSelection({ paid: ["sky-ultimate-tv", "netflix"], annual: [] });
    const first = await app.request(`/og/${encoded}.png`, {}, e);
    expect(first.headers.get("content-type")).toBe("image/png");
    const png = new Uint8Array(await first.arrayBuffer());
    expect([...png.slice(0, 4)]).toEqual([137, 80, 78, 71]);
    const second = await app.request(`/og/${encoded}.png`, {}, e);
    expect(new Uint8Array(await second.arrayBuffer())).toEqual(png);
    expect((await app.request("/og/not-a-state.png", {}, e)).headers.get("location")).toBe("/og-default.png");
  });

  it("never writes a preview image to the store, whatever the link holds", async () => {
    const e = env();
    let writes = 0;
    const put = e.FRESHNESS.put.bind(e.FRESHNESS);
    e.FRESHNESS.put = (async (...args: Parameters<typeof put>) => (writes++, put(...args))) as typeof put;
    const junk = encodeSelection({ paid: ["sky-ultimate-tv", "made-up-plan"], annual: [] });
    expect((await app.request(`/og/${junk}.png`, {}, e)).headers.get("content-type")).toBe("image/png");
    // Nothing real in the link: the stock image, and nothing drawn.
    const empty = encodeSelection({ paid: ["made-up-plan"], annual: [] });
    expect((await app.request(`/og/${empty}.png`, {}, e)).headers.get("location")).toBe("/og-default.png");
    expect(writes).toBe(0);
  });

  it("says which catalogue it is serving, and why", async () => {
    const e = env();
    const before = (await (await app.request("/api/health", {}, e)).json()) as { serving: string; why: string };
    expect(before).toMatchObject({ serving: "bundled", why: "the refresh job has not published yet" });
    await e.FRESHNESS.put(LIVE_KEY, JSON.stringify(bundled), { metadata: { basis: basisOf(bundled) } });
    const api = await app.request("/api/catalogue", {}, e);
    expect(api.headers.get("x-catalogue-basis")).toBe(basisOf(bundled));
    expect(((await (await app.request("/api/status", {}, e)).json()) as { serving: string }).serving).toBe("live");
  });

  it("sends a content policy that still allows the page's one inline script", async () => {
    const res = await app.request("/check/", {}, env());
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("referrer-policy")).toBe("strict-origin");
    const inline = indexHtml.match(/<script>([\s\S]*?)<\/script>/)![1]!;
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(inline));
    const hash = `sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}`;
    expect(INLINE_SCRIPT_HASH).toBe(hash);
    expect(res.headers.get("content-security-policy")).toContain(`'${hash}'`);
    // JSON and images carry no page policy.
    expect((await app.request("/api/health", {}, env())).headers.get("content-security-policy")).toBeNull();
  });

  it("lets only itself and the owner's portfolio frame it", async () => {
    const res = await app.request("/check/", {}, env());
    const policy = res.headers.get("content-security-policy")!;
    const ancestors = policy.split("; ").find((d) => d.startsWith("frame-ancestors "))!;
    expect(ancestors).toBe("frame-ancestors 'self' https://menyawi.com https://www.menyawi.com");
    expect(ancestors).not.toContain("*");
    // X-Frame-Options cannot name a site, and DENY would block the one we allow.
    expect(res.headers.get("x-frame-options")).toBeNull();
    expect(assetHeaders).not.toMatch(/x-frame-options/i);
    expect(assetHeaders).toMatch(/X-Content-Type-Options: nosniff/);
    // Nothing else in the policy is looser for it.
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).not.toMatch(/frame-src|child-src/);
  });

  it("keeps a plan name with a dollar sign intact in the preview tags", () => {
    const html = rewriteMeta(page, { title: "Save $& now", ogTitle: "$1 off", description: "d", image: "/x.png" });
    expect(html).toContain("<title>Save $&amp; now</title>");
    expect(html).toContain('og:title" content="$1 off"');
  });

  it("counts allowed events anonymously and ignores anything else", async () => {
    const added: string[] = [];
    const stub = { add: async (_day: string, name: string) => void added.push(name), totals: async () => ({ session: 2, selected: 1 }) };
    const e = { ...env(), METRICS: { idFromName: () => "id", get: () => stub } as unknown as Env["METRICS"] };
    const own = { method: "POST", headers: { "sec-fetch-site": "same-origin" } };
    expect((await app.request("/api/event?e=selected", own, e)).status).toBe(204);
    expect((await app.request("/api/event?e=email%40example.com", own, e)).status).toBe(204);
    // Another site, or a script with no browser behind it, counts for nothing.
    await app.request("/api/event?e=shared", { method: "POST", headers: { "sec-fetch-site": "cross-site" } }, e);
    await app.request("/api/event?e=shared", { method: "POST", headers: { origin: "https://elsewhere.example" } }, e);
    await app.request("/api/event?e=shared", { method: "POST" }, e);
    expect(added).toEqual(["selected"]);
    const status = (await (await app.request("/api/status", {}, e)).json()) as { metrics: { week: Record<string, number> } };
    expect(status.metrics.week).toEqual({ session: 2, selected: 1 });
  });

  it("serves each tool under its own title, canonical link and the live catalogue", async () => {
    const e: Env = {
      ...env(),
      ASSETS: { fetch: async () => new Response(indexHtml, { headers: { "content-type": "text/html" } }) } as unknown as Fetcher,
    };
    for (const [path, title] of [
      ["/check", "See what you get free · unbundle"],
      ["/mix", "Find the cheapest mix · unbundle"],
    ] as const) {
      const html = await (await app.request(path, {}, e)).text();
      expect(html).toContain(`<title>${title}</title>`);
      expect(html).toContain(`<link rel="canonical" href="http://localhost${path}"`);
      expect(html).toContain('id="catalogue-data"');
    }
    // The landing page keeps the default canonical link.
    const home = await (await app.request("/", {}, e)).text();
    expect(home).toContain('<link rel="canonical" href="https://unbundle.uk/"');
  });

  it("serves the plain app for a malformed share link", async () => {
    const ok = await app.request("/s/bm90LWpzb24", {}, env());
    expect(await ok.text()).toContain("<title>unbundle</title>");
  });
});
