// Runs inside workerd (see vitest.workers.config.ts): real KV, the real
// Metrics Durable Object and the Worker's own scheduled handler.
import { createExecutionContext, createScheduledController, waitOnExecutionContext } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { type Env } from "../../worker/index";
import { bundled } from "../../src/lib/catalogue-core";
import { SECURITY_HEADERS } from "../../worker/headers";
import { claimsByUrl, claimsOf } from "../../worker/refresh/claims";

const today = () => new Date().toISOString().slice(0, 10);
// The Worker under test, as wrangler.jsonc's main exports it.
const self = (exports as unknown as { default: Fetcher }).default;
const get = (path: string) => self.fetch(`https://unbundle.test${path}`);

afterEach(() => vi.restoreAllMocks());

describe("metrics in the Durable Object", () => {
  it("counts known events and ignores anything else", async () => {
    const post = (e: string) => self.fetch(`https://unbundle.test/api/event?e=${e}`, { method: "POST", headers: { "sec-fetch-site": "same-origin" } });
    for (const e of ["session", "session", "overlap", "not-an-event"]) expect((await post(e)).status).toBe(204);

    const status = (await (await get("/api/status")).json()) as { metrics: { week: Record<string, number> } };
    expect(status.metrics.week).toEqual({ session: 2, overlap: 1 });
  });
});

describe("framing", () => {
  it("names menyawi.com as the only outside site that may frame a page", async () => {
    const ancestors = SECURITY_HEADERS["content-security-policy"]!.split("; ").find((d) => d.startsWith("frame-ancestors "));
    expect(ancestors).toBe("frame-ancestors 'self' https://menyawi.com https://www.menyawi.com");
    expect(ancestors).not.toContain("*");
    // This runtime has no asset store, so a page cannot be drawn here: the
    // other headers are checked on a response the Worker does send.
    const res = await get("/api/health");
    expect(res.headers.get("x-frame-options")).toBeNull();
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("referrer-policy")).toBe("strict-origin");
  });
});

describe("the cron, end to end", () => {
  it("reads a batch of sources, confirms their quotes and publishes the dates", async () => {
    const byUrl = claimsByUrl(claimsOf(bundled));
    // Each source page states exactly the quotes the catalogue cites from it.
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = input instanceof Request ? input.url : String(input);
      const quotes = (byUrl.get(url) ?? []).map((c) => c.quote).filter(Boolean);
      return new Response(`<html><body>${quotes.map((q) => `<p>${q}</p>`).join("")}</body></html>`, {
        headers: { "content-type": "text/html" },
      });
    });
    const ai = { run: vi.fn(async () => ({ response: "{}" })), toMarkdown: vi.fn() };

    const ctx = createExecutionContext();
    await worker.scheduled(createScheduledController(), { ...(env as unknown as Env), AI: ai as unknown as Ai }, ctx);
    await waitOnExecutionContext(ctx);

    const read = fetchSpy.mock.calls.map(([input]) => (input instanceof Request ? input.url : String(input)));
    expect(read.length).toBe(Number((env as unknown as Env).SOURCE_BATCH));

    const status = (await (await get("/api/status")).json()) as {
      sources: { url: string; state: string; claims: number; confirmedToday: number }[];
    };
    for (const url of read) {
      const s = status.sources.find((x) => x.url === url)!;
      expect(s.state).toBe("ok");
      expect(s.confirmedToday).toBe(s.claims);
    }

    // The live catalogue served to visitors now carries today's date on those edges.
    const live = (await (await get("/api/catalogue")).json()) as typeof bundled;
    const checked = live.edges.filter((e) => read.includes(e.sourceUrl));
    expect(checked.length).toBeGreaterThan(0);
    for (const e of checked) expect(e.checkedAt).toBe(today());
  });

  it("marks a source that refuses as failing and changes no claim", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("no", { status: 403 }));
    const before = await (await get("/api/catalogue")).text();

    const ctx = createExecutionContext();
    const ai = { run: vi.fn(async () => ({ response: "{}" })), toMarkdown: vi.fn() };
    await worker.scheduled(createScheduledController(), { ...(env as unknown as Env), AI: ai as unknown as Ai }, ctx);
    await waitOnExecutionContext(ctx);

    const status = (await (await get("/api/status")).json()) as { sources: { state: string; failures: number }[] };
    expect(status.sources.some((s) => s.failures === 1)).toBe(true);
    expect(await (await get("/api/catalogue")).text()).toBe(before);
    expect(ai.run).not.toHaveBeenCalled();
  });
});

describe("what AI agents read", () => {
  it("serves the discovery files, the skill's digest and the MCP endpoint in the real runtime", async () => {
    const robots = await get("/robots.txt");
    expect(robots.headers.get("content-type")).toContain("text/plain");
    expect(await robots.text()).toContain("Content-Signal: search=yes, ai-input=yes");

    const index = (await (await get("/.well-known/agent-skills/index.json")).json()) as { skills: { url: string; digest: string }[] };
    const skill = await (await get(index.skills[0]!.url)).arrayBuffer();
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", skill))].map((b) => b.toString(16).padStart(2, "0")).join("");
    expect(index.skills[0]!.digest).toBe(`sha256:${hash}`);

    const openapi = (await (await get("/openapi.json")).json()) as { components: { schemas: { Catalogue: { type: string } } } };
    expect(openapi.components.schemas.Catalogue.type).toBe("object");

    const res = await self.fetch("https://unbundle.test/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "find_plans_including", arguments: { subscription: bundled.edges[0]!.to } } }),
    });
    const reply = (await res.json()) as { result: { content: { text: string }[]; isError?: boolean } };
    expect(reply.result.isError).toBeUndefined();
    expect(reply.result.content[0]!.text).toContain(`"${bundled.edges[0]!.quote}"`);

    const missing = await get("/.well-known/agent-card.json");
    expect(missing.status).toBe(404);
  });
});
