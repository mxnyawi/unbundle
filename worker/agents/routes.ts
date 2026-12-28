/**
 * The addresses AI agents use: the discovery files, the catalogue as text,
 * search and the MCP endpoint. All public, read-only and free of state, so
 * every answer may be read from any site (Access-Control-Allow-Origin: *).
 */
import type { Context as HonoContext, Hono } from "hono";
import type { Catalogue } from "../../data/schema";
import { todayISO } from "../../src/lib/money";
import { indexCatalogue } from "../../src/lib/reach";
import { aiCatalog, apiCatalog, openApi, robotsTxt, SERVER, serverCard, sitemapXml, SKILL_PATH, skillMd, skillsIndex } from "./discovery";
import { handleRpc, rpcError } from "./mcp";
import { comparePageMarkdown, llmsFullTxt, llmsTxt, MAX_QUERY, pageMarkdown, planPageMarkdown, searchMarkdown, servicePageMarkdown, tokensOf, type PageName } from "./text";

const CACHE = "public, max-age=300";
const OPEN = { "access-control-allow-origin": "*" };
const MARKDOWN = "text/markdown; charset=utf-8";
/** The largest MCP request read: a full check_plans call is far smaller. */
const MAX_BODY = 16_384;
const MAX_BATCH = 10;

const originOf = (c: { req: { url: string } }) => new URL(c.req.url).origin;

function send(body: string, type: string, extra: Record<string, string> = {}, status = 200): Response {
  return new Response(body, { status, headers: { "content-type": type, "cache-control": CACHE, ...OPEN, ...extra } });
}
const json = (value: unknown, type = "application/json", status = 200, extra: Record<string, string> = {}) =>
  send(JSON.stringify(value, null, 2), type, extra, status);

/** A page as Markdown, for a request that asked for it (see wantsMarkdown). */
export function markdownPage(page: PageName, catalogue: Catalogue, origin: string): Response {
  const body = pageMarkdown(page, indexCatalogue(catalogue), origin, todayISO());
  return send(body, MARKDOWN, { "cache-control": "public, max-age=60", vary: "Accept", "x-markdown-tokens": String(tokensOf(body)) });
}

/** One plan's page as Markdown. */
export function planMarkdown(id: string, catalogue: Catalogue, origin: string): Response {
  const body = planPageMarkdown(indexCatalogue(catalogue), id, origin, todayISO());
  const extra = { "cache-control": "public, max-age=60", vary: "Accept" };
  if (body === null) return send(`# No such plan\n\nEvery plan is listed at <${origin}/plans>.\n`, MARKDOWN, extra, 404);
  return send(body, MARKDOWN, { ...extra, "x-markdown-tokens": String(tokensOf(body)) });
}

/** Every plan that includes one subscription, as Markdown. */
export function serviceMarkdown(id: string, catalogue: Catalogue, origin: string): Response {
  const body = servicePageMarkdown(indexCatalogue(catalogue), id, origin, todayISO());
  const extra = { "cache-control": "public, max-age=60", vary: "Accept" };
  if (body === null) return send(`# No plan includes that today\n\nEvery plan is listed at <${origin}/plans>.\n`, MARKDOWN, extra, 404);
  return send(body, MARKDOWN, { ...extra, "x-markdown-tokens": String(tokensOf(body)) });
}

/** Two plans side by side, as Markdown. */
export function compareMarkdown(pair: string, catalogue: Catalogue, origin: string): Response {
  const body = comparePageMarkdown(indexCatalogue(catalogue), pair, origin, todayISO());
  const extra = { "cache-control": "public, max-age=60", vary: "Accept" };
  if (body === null) return send(`# No such comparison\n\nEvery plan is listed at <${origin}/plans>.\n`, MARKDOWN, extra, 404);
  return send(body, MARKDOWN, { ...extra, "x-markdown-tokens": String(tokensOf(body)) });
}

export function registerAgentRoutes<E extends { Bindings: object }>(app: Hono<E>, catalogueOf: (env: E["Bindings"]) => Promise<Catalogue>): void {
  const plain = "text/plain; charset=utf-8";
  type C = HonoContext<E>;

  app.get("/robots.txt", (c) => send(robotsTxt(originOf(c)), plain));
  app.get("/sitemap.xml", async (c: C) => send(sitemapXml(originOf(c), indexCatalogue(await catalogueOf(c.env)), todayISO()), "application/xml; charset=utf-8"));
  app.get("/llms.txt", async (c: C) => send(llmsTxt(await catalogueOf(c.env), originOf(c), todayISO()), plain));
  app.get("/llms-full.txt", async (c: C) => send(llmsFullTxt(indexCatalogue(await catalogueOf(c.env)), originOf(c), todayISO()), plain));
  app.get("/openapi.json", (c) => json(openApi(originOf(c)), "application/vnd.oai.openapi+json;version=3.1"));

  app.get("/.well-known/api-catalog", (c) => json(apiCatalog(originOf(c)), "application/linkset+json"));
  app.get("/.well-known/agent-skills/index.json", async (c) => json(await skillsIndex(originOf(c))));
  app.get(SKILL_PATH, (c) => send(skillMd(originOf(c)), MARKDOWN));
  app.get("/.well-known/mcp/server-card.json", (c) => json(serverCard(originOf(c))));
  app.get("/.well-known/ai-catalog.json", (c) => json(aiCatalog(originOf(c))));

  app.get("/.well-known/search", async (c: C) => {
    const q = (c.req.query("q") ?? "").trim();
    if (!q) {
      return send(`# Search needs a query\n\nAdd one: \`${originOf(c)}/.well-known/search?q=netflix\`. Search by plan, provider, kind of plan or subscription.\n`, MARKDOWN, {}, 400);
    }
    const body = searchMarkdown(indexCatalogue(await catalogueOf(c.env)), q.slice(0, MAX_QUERY), originOf(c), todayISO());
    return send(body, MARKDOWN, { "x-markdown-tokens": String(tokensOf(body)) });
  });

  const mcpHeaders = { "cache-control": "no-store", ...OPEN };
  const rpc = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json", ...mcpHeaders } });

  app.options("/mcp", () =>
    new Response(null, {
      status: 204,
      headers: {
        ...OPEN,
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers": "content-type, accept, mcp-protocol-version, mcp-session-id",
        "access-control-max-age": "86400",
      },
    }),
  );

  app.post("/mcp", async (c: C) => {
    const raw = await c.req.text();
    if (raw.length > MAX_BODY) return rpc(rpcError(null, -32600, "The request is too large."), 413);
    let message: unknown;
    try {
      message = JSON.parse(raw);
    } catch {
      return rpc(rpcError(null, -32700, "The request is not JSON."), 400);
    }
    const ctx = { ix: indexCatalogue(await catalogueOf(c.env)), origin: originOf(c), today: todayISO(), server: SERVER };
    if (Array.isArray(message)) {
      if (message.length === 0 || message.length > MAX_BATCH) return rpc(rpcError(null, -32600, `Send between 1 and ${MAX_BATCH} messages.`), 400);
      const replies = message.map((m) => handleRpc(m, ctx)).filter((r) => r !== null);
      return replies.length ? rpc(replies) : new Response(null, { status: 202, headers: mcpHeaders });
    }
    const one = handleRpc(message, ctx);
    return one ? rpc(one) : new Response(null, { status: 202, headers: mcpHeaders });
  });

  // No stream is offered and there is no session to end: only POST does anything.
  app.all("/mcp", () => {
    const res = rpc(rpcError(null, -32600, "Send JSON-RPC with POST."), 405);
    res.headers.set("allow", "POST, OPTIONS");
    return res;
  });
}
