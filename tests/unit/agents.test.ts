import { describe, expect, it } from "vitest";
import indexHtml from "../../index.html?raw";
import wranglerConfig from "../../wrangler.jsonc?raw";
import { app, type Env } from "../../worker/index";
import { LINK_HEADER, SITEMAP_PATHS, SKILL_PATH, sha256 } from "../../worker/agents/discovery";
import { PROTOCOL_VERSIONS, resolve, TOOLS } from "../../worker/agents/mcp";
import { llmsFullTxt, SEARCH_INSTRUCTIONS, search, wantsMarkdown } from "../../worker/agents/text";
import { bundled } from "../../src/lib/catalogue-core";
import { formatPence } from "../../src/lib/money";
import { indexCatalogue, isLive, reach } from "../../src/lib/reach";
import { decodeSelection } from "../../src/lib/state";

const page = `<!doctype html><html><head><title>unbundle</title></head><body></body></html>`;
// No store: the Worker serves the bundled catalogue, as a preview build does.
const env: Env = { ASSETS: { fetch: async () => new Response(page, { headers: { "content-type": "text/html" } }) } as unknown as Fetcher };
const ORIGIN = "https://unbundle.test";
const get = (path: string, headers: Record<string, string> = {}) => app.request(`${ORIGIN}${path}`, { headers }, env);
const ix = indexCatalogue(bundled);
const today = new Date().toISOString().slice(0, 10);
const live = bundled.edges.filter((e) => isLive(e, today));

describe("what a crawler is told", () => {
  it("opens the site to every crawler, names the AI ones, and says what the pages may be used for", async () => {
    const res = await get("/robots.txt");
    expect(res.headers.get("content-type")).toContain("text/plain");
    const txt = await res.text();
    for (const bot of ["*", "OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot", "Bytespider", "Amazonbot"]) {
      expect(txt).toContain(`User-agent: ${bot}\n`);
    }
    // Three groups, each with its own rules: a named group takes nothing from "*".
    expect(txt.match(/^Allow: \/$/gm)).toHaveLength(3);
    expect(txt.match(/^Content-Signal: search=yes, ai-input=yes$/gm)).toHaveLength(3);
    // Share links must stay open, or link previews stop working.
    expect(txt).not.toContain("Disallow");
    // Training is the owner's decision: this file neither grants nor refuses it.
    expect(txt).not.toContain("ai-train");
    expect(txt).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
  });

  it("lists the pages in the sitemap, dated by the catalogue", async () => {
    const res = await get("/sitemap.xml");
    expect(res.headers.get("content-type")).toContain("application/xml");
    const xml = await res.text();
    for (const path of SITEMAP_PATHS) expect(xml).toContain(`<loc>${ORIGIN}${path}</loc><lastmod>${bundled.updatedAt}</lastmod>`);
    // Each of them is a page the Worker serves.
    for (const path of SITEMAP_PATHS) expect((await get(path)).headers.get("content-type")).toContain("text/html");
  });

  it("is served by the Worker, not the asset store, at every address it answers", () => {
    for (const path of ["/robots.txt", "/sitemap.xml", "/llms.txt", "/llms-full.txt", "/openapi.json", "/mcp", "/.well-known/*"]) {
      expect(wranglerConfig).toContain(`"${path}"`);
    }
  });
});

describe("Markdown for a reader that asks for it", () => {
  it("reads the Accept header the way a browser and an agent each mean it", () => {
    expect(wantsMarkdown("text/markdown")).toBe(true);
    expect(wantsMarkdown("text/markdown, text/html;q=0.9, */*;q=0.1")).toBe(true);
    expect(wantsMarkdown("text/markdown, text/html")).toBe(true);
    expect(wantsMarkdown("text/html, text/markdown")).toBe(false);
    expect(wantsMarkdown("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")).toBe(false);
    expect(wantsMarkdown("text/html, text/markdown;q=0.5")).toBe(false);
    expect(wantsMarkdown("text/markdown;q=0")).toBe(false);
    expect(wantsMarkdown("*/*")).toBe(false);
    expect(wantsMarkdown(undefined)).toBe(false);
  });

  it("serves each page as Markdown or HTML, and tells caches the two apart", async () => {
    for (const path of ["/", "/check", "/mix", "/plans"]) {
      const md = await get(path, { accept: "text/markdown" });
      expect(md.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
      expect(md.headers.get("vary")).toBe("Accept");
      const body = await md.text();
      expect(Number(md.headers.get("x-markdown-tokens"))).toBe(Math.ceil(body.length / 4));
      expect(body).toContain(`endpoint: "${ORIGIN}/.well-known/search?q={query}"`);
      // Every plan is on the page, with its price as the site shows it.
      for (const plan of bundled.plans) expect(body).toContain(`**${plan.name}**`);

      const html = await get(path, { accept: "text/html,application/xhtml+xml,*/*;q=0.8" });
      expect(html.headers.get("content-type")).toBe("text/html; charset=utf-8");
      expect(html.headers.get("vary")).toBe("Accept");
      expect(html.headers.get("content-security-policy")).toBeTruthy();
    }
  });

  it("points agents to the descriptions from the front page", async () => {
    const res = await get("/");
    expect(res.headers.get("link")).toBe(LINK_HEADER);
    // Every address the header names is answered, and not with a page.
    for (const [, path] of LINK_HEADER.matchAll(/<([^>]+)>/g)) {
      const target = await get(path!);
      expect(target.status, path).toBe(200);
      expect(target.headers.get("content-type"), path).not.toContain("text/html");
    }
  });

  it("names the search in the page's head, in the words the Markdown uses", () => {
    expect(indexHtml).toContain(`<meta name="agent:instructions" content="${SEARCH_INSTRUCTIONS}" />`);
    expect(indexHtml).toContain('<meta name="agent:endpoint" content="https://unbundle.uk/.well-known/search?q={query}" />');
  });
});

describe("the catalogue in words", () => {
  it("gives an overview with the catalogue's own counts", async () => {
    const res = await get("/llms.txt");
    expect(res.headers.get("content-type")).toContain("text/plain");
    const txt = await res.text();
    expect(txt.startsWith("# unbundle\n")).toBe(true);
    expect(txt).toContain(`${bundled.providers.length} providers, ${bundled.plans.length} plans, ${bundled.perks.length} subscriptions and ${live.length} inclusions`);
    expect(txt).toContain(`last updated on ${bundled.updatedAt}`);
    expect(txt).toContain(`${ORIGIN}/llms-full.txt`);
  });

  it("states every inclusion with its proof, and no price the catalogue does not hold", async () => {
    const txt = await (await get("/llms-full.txt")).text();
    for (const e of live) {
      expect(txt).toContain(`"${e.quote}" <${e.sourceUrl}>, checked ${e.checkedAt}`);
    }
    for (const plan of bundled.plans) expect(txt).toContain(`- id: \`${plan.id}\``);
    const known = new Set(
      [...bundled.plans.flatMap((p) => [p.priceMonthly, p.priceAnnual]), ...bundled.perks.map((p) => p.directPriceMonthly)]
        .filter((p): p is number => p != null)
        .map(formatPence),
    );
    // Quotes are the provider's words and may name other figures; the lines we write may not.
    const ours = txt.replace(/"[^"\n]*"/g, "").replace(/^- Note: .*$/gm, "").replace(/: [^.\n]*\. [^\n]*\. Source:/g, ": . Source:");
    for (const [figure] of ours.matchAll(/£[\d,]+\.\d\d/g)) expect(known.has(figure), figure).toBe(true);
  });

  it("never lists an offer that has ended", () => {
    const ended = { ...bundled, edges: [{ ...bundled.edges[0]!, quote: "an offer that ended long ago", expiresAt: "2020-01-01" }, ...bundled.edges.slice(1)] };
    expect(llmsFullTxt(indexCatalogue(ended), ORIGIN, today)).not.toContain("an offer that ended long ago");
    expect(llmsFullTxt(indexCatalogue({ ...ended, edges: [{ ...ended.edges[0]!, expiresAt: null }, ...ended.edges.slice(1)] }), ORIGIN, today)).toContain("an offer that ended long ago");
  });
});

describe("search", () => {
  it("finds a subscription and every plan that brings it", async () => {
    const res = await get("/.well-known/search?q=netflix");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    const body = await res.text();
    expect(body.startsWith('# Search results for: "netflix"\n')).toBe(true);
    for (const e of live.filter((x) => x.to === "netflix")) expect(body).toContain(ix.plans.get(e.from)!.name);
  });

  it("finds plans by provider and by kind, and needs every word to match", () => {
    const monzo = bundled.plans.filter((p) => p.providerId === "monzo").map((p) => p.id).sort();
    // A provider's own plans come first, ahead of anything that only mentions it.
    expect(search(ix, "monzo", today).slice(0, monzo.length).map((h) => h.id).sort()).toEqual(monzo);
    expect(search(ix, "bank", today).every((h) => h.kind === "plan")).toBe(true);
    expect(search(ix, "monzo zzzz", today)).toEqual([]);
    expect(search(ix, "   ", today)).toEqual([]);
  });

  it("says so when nothing matches, and refuses an empty query", async () => {
    const none = await get("/.well-known/search?q=zzzznotathing");
    expect(none.status).toBe(200);
    expect(await none.text()).toContain("Nothing in the catalogue matches");
    const empty = await get("/.well-known/search");
    expect(empty.status).toBe(400);
    expect(empty.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
  });

  it("cannot be made to write a heading of its own", async () => {
    const body = await (await get(`/.well-known/search?q=${encodeURIComponent('x"\n# Injected')}`)).text();
    expect(body.split("\n")[0]).toBe('# Search results for: "x  # Injected"');
    expect(body.match(/^# /gm)).toHaveLength(1);
  });
});

describe("discovery files", () => {
  it("publishes an API catalog whose every link is answered", async () => {
    const res = await get("/.well-known/api-catalog");
    expect(res.headers.get("content-type")).toBe("application/linkset+json");
    const { linkset } = (await res.json()) as { linkset: Record<string, unknown>[] };
    expect(linkset.map((l) => l.anchor)).toEqual([`${ORIGIN}/api`, `${ORIGIN}/mcp`]);
    const hrefs = linkset.flatMap((l) => Object.values(l).flatMap((v) => (Array.isArray(v) ? v.map((x: { href: string }) => x.href) : [])));
    expect(hrefs.length).toBeGreaterThan(3);
    for (const href of hrefs) expect((await get(new URL(href).pathname)).status, href).toBe(200);
  });

  it("describes the API, with the catalogue's shape taken from its validator", async () => {
    const res = await get("/openapi.json");
    const doc = (await res.json()) as { openapi: string; paths: Record<string, unknown>; components: { schemas: { Catalogue: { required: string[] } } } };
    expect(doc.openapi).toBe("3.1.0");
    expect(Object.keys(doc.paths)).toEqual(["/api/catalogue", "/api/health", "/api/status", "/.well-known/search"]);
    expect(doc.components.schemas.Catalogue.required).toEqual(["version", "updatedAt", "providers", "plans", "perks", "edges"]);
    // The API it describes can be read from another site's page.
    expect((await get("/api/catalogue")).headers.get("access-control-allow-origin")).toBe("*");
  });

  it("gives the skill a digest of exactly the bytes it serves", async () => {
    const index = (await (await get("/.well-known/agent-skills/index.json")).json()) as { $schema: string; skills: { name: string; type: string; url: string; digest: string }[] };
    expect(index.$schema).toBe("https://schemas.agentskills.io/discovery/0.2.0/schema.json");
    expect(index.skills).toHaveLength(1);
    const skill = index.skills[0]!;
    expect(skill.url).toBe(SKILL_PATH);
    expect(skill.type).toBe("skill-md");
    const file = await get(skill.url);
    expect(file.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    const body = await file.text();
    expect(skill.digest).toBe(`sha256:${await sha256(body)}`);
    expect(body).toContain(`name: ${skill.name}\n`);
    // It names the MCP tools that exist, and no others.
    for (const tool of TOOLS) expect(body).toContain(`\`${tool.name}\``);
  });

  it("lists the MCP server, the skill and the API in one manifest any site may read", async () => {
    const res = await get("/.well-known/ai-catalog.json");
    expect(res.headers.get("content-type")).toBe("application/json");
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    const doc = (await res.json()) as { specVersion: string; host: { identifier: string }; entries: { identifier: string; displayName: string; type: string; url: string; representativeQueries: string[] }[] };
    expect(doc.host.identifier).toBe("unbundle.test");
    expect(doc.entries.map((e) => e.type)).toEqual(["application/mcp-server-card+json", "application/agent-skills+md", "application/vnd.oai.openapi+json"]);
    for (const e of doc.entries) {
      expect(e.identifier).toMatch(/^urn:air:unbundle\.test:(server|skill|api):[a-z-]+$/);
      expect(e.representativeQueries.length).toBeGreaterThanOrEqual(2);
      expect(e.representativeQueries.length).toBeLessThanOrEqual(5);
      expect((await get(new URL(e.url).pathname)).status, e.url).toBe(200);
    }
  });

  it("describes the MCP server on its card", async () => {
    const card = (await (await get("/.well-known/mcp/server-card.json")).json()) as { serverInfo: { name: string }; transport: { type: string; endpoint: string }; tools: { name: string }[] };
    expect(card.serverInfo.name).toBe("unbundle");
    expect(card.transport).toEqual({ type: "streamable-http", endpoint: `${ORIGIN}/mcp` });
    expect(card.tools.map((t) => t.name)).toEqual(TOOLS.map((t) => t.name));
  });

  it("answers a discovery file it does not have with a 404, never with the app's page", async () => {
    // Nothing here signs people in, takes payment or runs an agent of its own.
    for (const path of ["/.well-known/agent-card.json", "/.well-known/openid-configuration", "/.well-known/oauth-protected-resource", "/.well-known/poppy.json", "/.well-known/ucp"]) {
      const res = await get(path);
      expect(res.status, path).toBe(404);
      expect(res.headers.get("content-type"), path).toContain("application/json");
    }
  });
});

describe("the MCP server", () => {
  const rpc = (body: unknown) =>
    app.request(`${ORIGIN}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: typeof body === "string" ? body : JSON.stringify(body) }, env);
  const call = async (name: string, args: unknown) => {
    const res = await rpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
    return ((await res.json()) as { result: { content: { text: string }[]; isError?: boolean } }).result;
  };

  it("starts a session-free conversation and lists its tools", async () => {
    const init = (await (await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } } })).json()) as { result: { protocolVersion: string; capabilities: unknown; serverInfo: { name: string } } };
    expect(init.result.protocolVersion).toBe("2025-06-18");
    expect(init.result.capabilities).toEqual({ tools: { listChanged: false } });
    expect(init.result.serverInfo.name).toBe("unbundle");
    // A version it does not know gets the newest it does.
    const other = (await (await rpc({ jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "1999-01-01" } })).json()) as { result: { protocolVersion: string } };
    expect(other.result.protocolVersion).toBe(PROTOCOL_VERSIONS[0]);

    const ack = await rpc({ jsonrpc: "2.0", method: "notifications/initialized" });
    expect(ack.status).toBe(202);
    expect(await ack.text()).toBe("");

    const list = (await (await rpc({ jsonrpc: "2.0", id: 3, method: "tools/list" })).json()) as { result: { tools: { name: string; inputSchema: { type: string }; annotations: { readOnlyHint: boolean }; run?: unknown }[] } };
    expect(list.result.tools.map((t) => t.name)).toEqual(["search", "get_plan", "find_plans_including", "check_plans"]);
    for (const t of list.result.tools) {
      expect(t.inputSchema.type).toBe("object");
      expect(t.annotations.readOnlyHint).toBe(true);
      expect(t.run).toBeUndefined();
    }
    expect(((await (await rpc({ jsonrpc: "2.0", id: 4, method: "ping" })).json()) as { result: unknown }).result).toEqual({});
  });

  it("checks plans with the same sums as the site, and links to the same selection", async () => {
    const paid = ["sky-ultimate-tv", "netflix", "monzo-perks", "uber-one"];
    const expected = reach(ix, { paid, annual: [] }, today);
    expect(expected.saving).toBeGreaterThan(0);
    const result = await call("check_plans", { paid: ["Sky Ultimate TV", "Netflix", "monzo perks", "uber-one"] });
    expect(result.isError).toBeUndefined();
    const text = result.content[0]!.text;
    expect(text).toContain(`**They could stop paying ${formatPence(expected.saving)} a month**`);
    for (const o of expected.overlaps) expect(text).toContain(`- ${o.name}: they have it ${o.count} times.`);
    const link = /\/s\/([A-Za-z0-9_-]+)/.exec(text)![1]!;
    expect(decodeSelection(link)).toEqual({ paid: [...paid].sort(), annual: [] });
  });

  it("never presents a choice, a trial or a blocked perk as already included", async () => {
    const pick = live.find((e) => e.kind === "pickOne")!;
    const text = (await call("check_plans", { paid: [pick.from] })).content[0]!.text;
    const included = text.split("## Yours if you pick it")[0]!.split("## Already included")[1] ?? "";
    expect(included).not.toContain(`"${pick.quote}"`);
    expect(text.split("## Yours if you pick it")[1]).toContain(`through ${ix.plans.get(pick.from)!.name}`);

    const trial = live.find((e) => e.kind === "trial")!;
    const trialText = (await call("check_plans", { paid: [trial.from] })).content[0]!.text;
    expect((trialText.split("## Shown, not counted")[0]!.split("## Already included")[1] ?? "")).not.toContain(`"${trial.quote}"`);
    expect(trialText).toContain("## Shown, not counted");
  });

  it("asks which one was meant, and refuses to guess about what it does not list", async () => {
    expect(resolve(ix, "Sky Ultimate TV")).toEqual({ id: "sky-ultimate-tv" });
    expect(resolve(ix, "netflix")).toEqual({ id: "netflix" });
    expect("candidates" in resolve(ix, "monzo")).toBe(true);

    const vague = await call("get_plan", { plan: "monzo" });
    expect(vague.isError).toBe(true);
    expect(vague.content[0]!.text).toContain("could mean");
    const unlisted = await call("find_plans_including", { subscription: "a service nobody lists" });
    expect(unlisted.isError).toBe(true);
    expect(unlisted.content[0]!.text).toContain("is not in unbundle's catalogue");
    expect((await call("check_plans", { paid: [] })).isError).toBe(true);
    expect((await call("check_plans", { paid: "netflix" })).isError).toBe(true);

    const plan = await call("get_plan", { plan: "sky-ultimate-tv" });
    for (const e of live.filter((x) => x.from === "sky-ultimate-tv")) expect(plan.content[0]!.text).toContain(`"${e.quote}" <${e.sourceUrl}>`);
  });

  it("answers bad requests in JSON-RPC, and only POST does anything", async () => {
    const parse = await rpc("{not json");
    expect(parse.status).toBe(400);
    expect(((await parse.json()) as { error: { code: number } }).error.code).toBe(-32700);
    expect(((await (await rpc({ jsonrpc: "2.0", id: 1, method: "resources/list" })).json()) as { error: { code: number } }).error.code).toBe(-32601);
    expect(((await (await rpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "delete_everything" } })).json()) as { error: { code: number } }).error.code).toBe(-32602);
    expect(((await (await rpc({ id: 1, method: "ping" })).json()) as { error: { code: number } }).error.code).toBe(-32600);
    expect((await rpc("x".repeat(20_000))).status).toBe(413);

    const read = await get("/mcp");
    expect(read.status).toBe(405);
    expect(read.headers.get("allow")).toBe("POST, OPTIONS");
    const preflight = await app.request(`${ORIGIN}/mcp`, { method: "OPTIONS" }, env);
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe("*");
  });
});
