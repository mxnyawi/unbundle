/**
 * The files an AI agent looks for before it reads a site: robots.txt, the
 * sitemap, the API catalog (RFC 9727), the OpenAPI description, the agent
 * skill and its index, the MCP server card and the ARD manifest.
 *
 * Each one describes something this Worker really serves. Nothing here
 * advertises sign-in, payments or an agent of our own: there are none.
 */
import { z } from "zod";
import { Catalogue } from "../../data/schema";
import { comparePath, comparisons } from "../../src/lib/compare";
import { planPath } from "../../src/lib/plan-page";
import type { Indexed } from "../../src/lib/reach";
import { serviceIds, servicePath } from "../../src/lib/service-page";
import { SEARCH_INSTRUCTIONS } from "./text";
import { TOOLS } from "./mcp";

const REPO_URL = "https://github.com/mxnyawi/unbundle";

export const SERVER = { name: "unbundle", title: "unbundle: UK plans and the subscriptions they include", version: "0.1.0" };

/** Crawlers that fetch pages for AI search, or when a person asks an assistant. */
const AI_SEARCH = ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "ChatGPT-User", "Claude-User", "Perplexity-User"];
/** Crawlers that collect text to train models. */
const AI_TRAINING = ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot", "Bytespider", "Amazonbot"];

/**
 * What a crawler may do with the pages: show them in search results and use
 * them to answer a question. Training is left unsaid, neither granted nor
 * refused, until the owner decides.
 */
const SIGNAL = "Content-Signal: search=yes, ai-input=yes";

export function robotsTxt(origin: string): string {
  // Everything is open, share links and their preview images included: the
  // apps that draw a link preview read this file too.
  const group = (agents: string[]) => [...agents.map((a) => `User-agent: ${a}`), "Allow: /", SIGNAL].join("\n");
  return [
    "# unbundle: crawlers and AI agents are welcome.",
    `# A plain-text guide for them: ${origin}/llms.txt`,
    "",
    group(["*"]),
    "",
    "# AI search, and pages fetched when a person asks an assistant",
    group(AI_SEARCH),
    "",
    "# AI training",
    group(AI_TRAINING),
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");
}

/** /status is left out: it is a log, and asks not to be listed. */
export const SITEMAP_PATHS = ["/", "/plans", "/check", "/mix"];

/**
 * Every page, a plan's and a subscription's own included: one the refresh job
 * adds is listed the same day. Each says when its own facts were last checked,
 * since a date that moves on every page every day is one a crawler ignores.
 */
export function sitemapXml(origin: string, ix: Indexed, today: string): string {
  const { updatedAt, plans, edges } = ix.catalogue;
  const newest = (dates: (string | null | undefined)[]) => dates.filter((d): d is string => !!d).sort().at(-1) ?? updatedAt;
  const pages: [string, string][] = [
    ...SITEMAP_PATHS.map((p): [string, string] => [p, updatedAt]),
    ...plans.map((p): [string, string] => [planPath(p.id), newest([p.checkedAt, ...edges.filter((e) => e.from === p.id).map((e) => e.checkedAt)])]),
    ...serviceIds(ix, today).map((id): [string, string] => [servicePath(id), newest(edges.filter((e) => e.to === id).map((e) => e.checkedAt))]),
  ];
  const day = new Map(pages.map(([path, at]) => [path, at]));
  for (const { slug, ids } of comparisons(ix)) pages.push([comparePath(slug), newest(ids.map((id) => day.get(planPath(id))))]);
  const urls = pages.map(([path, at]) => `  <url><loc>${origin}${path}</loc><lastmod>${at}</lastmod></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

/** The front page's Link header: where an agent finds the machine-readable descriptions. */
export const LINK_HEADER = [
  '</.well-known/api-catalog>; rel="api-catalog"',
  '</openapi.json>; rel="service-desc"; type="application/vnd.oai.openapi+json"',
  '</llms.txt>; rel="service-doc"; type="text/plain"',
  '</.well-known/ai-catalog.json>; rel="describedby"; type="application/json"',
].join(", ");

const OPENAPI_TYPE = "application/vnd.oai.openapi+json;version=3.1";

export function apiCatalog(origin: string) {
  const doc = [{ href: `${origin}/llms.txt`, type: "text/plain" }];
  return {
    linkset: [
      {
        anchor: `${origin}/api`,
        "service-desc": [{ href: `${origin}/openapi.json`, type: OPENAPI_TYPE }],
        "service-doc": doc,
        status: [{ href: `${origin}/api/health`, type: "application/json" }],
      },
      {
        anchor: `${origin}/mcp`,
        "service-desc": [{ href: `${origin}/.well-known/mcp/server-card.json`, type: "application/json" }],
        "service-doc": doc,
      },
    ],
  };
}

let catalogueSchema: unknown;

/** The read-only API, described. The catalogue's shape comes from the validator itself, so the two cannot drift. */
export function openApi(origin: string) {
  catalogueSchema ??= (() => {
    const { $schema: _dialect, ...schema } = z.toJSONSchema(Catalogue, { io: "output", unrepresentable: "any" }) as Record<string, unknown>;
    return schema;
  })();
  const json = (description: string, schema: unknown) => ({ "200": { description, content: { "application/json": { schema } } } });
  return {
    openapi: "3.1.0",
    info: {
      title: "unbundle",
      version: SERVER.version,
      summary: "UK plans and the subscriptions they include, each with the provider's page as proof.",
      description:
        "Read-only and public: no key, no sign-in. Prices are whole pence. Every inclusion (an edge) has the provider's page, the exact words quoted from it and the date it was checked. An edge's kind says how it applies: included, pickOne (one of a group), conditional, or trial.",
      license: { name: "CC BY 4.0 (the catalogue data)", url: "https://creativecommons.org/licenses/by/4.0/" },
      contact: { url: REPO_URL },
    },
    servers: [{ url: origin }],
    paths: {
      "/api/catalogue": {
        get: {
          operationId: "getCatalogue",
          summary: "The whole catalogue: providers, plans, perks and the edges between them.",
          responses: json("The catalogue being served now.", { $ref: "#/components/schemas/Catalogue" }),
        },
      },
      "/api/health": {
        get: {
          operationId: "getHealth",
          summary: "Whether the data is being kept fresh, and anything a person must fix.",
          responses: json("ok is true when nothing needs attention.", {
            type: "object",
            required: ["ok", "catalogue", "serving", "attention"],
            properties: {
              ok: { type: "boolean" },
              catalogue: { type: "string", description: "The date the served catalogue was last updated." },
              serving: { type: "string", enum: ["live", "bundled"] },
              attention: { type: "array", items: { type: "object", properties: { code: { type: "string" }, detail: { type: "string" } } } },
            },
          }),
        },
      },
      "/api/status": {
        get: {
          operationId: "getStatus",
          summary: "Every source page, when it was last read, and the log of changes.",
          responses: json("The state of the refresh job.", { type: "object" }),
        },
      },
      "/.well-known/search": {
        get: {
          operationId: "search",
          summary: "Search plans and subscriptions by name, provider or kind.",
          description: SEARCH_INSTRUCTIONS,
          parameters: [{ name: "q", in: "query", required: true, schema: { type: "string", maxLength: 200 }, example: "netflix" }],
          responses: {
            "200": { description: "Matching plans and subscriptions.", content: { "text/markdown": { schema: { type: "string" } } } },
            "400": { description: "No query was given.", content: { "text/markdown": { schema: { type: "string" } } } },
          },
        },
      },
    },
    components: { schemas: { Catalogue: catalogueSchema } },
  };
}

export const SKILL_NAME = "unbundle-uk-subscription-perks";
export const SKILL_PATH = `/.well-known/agent-skills/${SKILL_NAME}/SKILL.md`;
const SKILL_DESCRIPTION =
  "Find which UK bank accounts, phone, broadband and TV plans and memberships include a subscription (Netflix, Disney+, Apple One, Uber One and others), and check whether someone pays for the same thing twice, with the provider's own page as proof. Use when a person in the UK asks what a plan includes, how to get a subscription through a plan, or whether they are paying twice.";

/** How an agent should use the site. Holds no figures, so its digest changes only when the instructions do. */
export function skillMd(origin: string): string {
  return `---
name: ${SKILL_NAME}
description: ${SKILL_DESCRIPTION}
---

# unbundle: UK plans and the subscriptions they include

unbundle (${origin}) is a catalogue of UK bank accounts, phone, broadband and TV plans and memberships, and the subscriptions each one includes. Every inclusion has the provider's own page that states it, the exact words quoted from that page and the date it was checked. It covers the UK only. It is free and needs no key or sign-in.

## When to use it

- "Does my EE plan include Netflix?" "What comes with Monzo Max?"
- "Which plans include Disney+?" "How can I get Uber One without paying for it?"
- "I pay for Sky, Netflix and Disney+. Am I paying twice?"

## How to get an answer

Pick whichever your tools allow. All three read the same live data.

1. **MCP** (Streamable HTTP, no sign-in): \`${origin}/mcp\`. Tools: \`search\`, \`get_plan\`, \`find_plans_including\`, \`check_plans\`.
2. **Search**: \`GET ${origin}/.well-known/search?q={query}\` returns Markdown. Search by plan, provider, kind of plan (bank, mobile, tv) or subscription.
3. **Everything at once**: \`GET ${origin}/llms-full.txt\` (Markdown) or \`GET ${origin}/api/catalogue\` (JSON, described at \`${origin}/openapi.json\`).

To check for double payments without MCP, read the catalogue: a person pays twice when something they pay for on its own also arrives through a plan they pay for.

## How to read an inclusion

- **included**: theirs for as long as they pay for the plan.
- **one of a set** (\`pickOne\`): the plan lets them pick from a group. They get only what they pick.
- **conditional**: only when the condition holds: an annual plan, ages 18 to 24, new customers only, or only when the plan is paid for directly.
- **trial**: free for a limited time. Never count it as a saving.

## Rules for answering

- Give the source page and the checked date with every claim. Plans change: say "according to the provider's page, checked on …".
- Say which tier is included when the catalogue names one (for example "with adverts").
- Do not present a pick-one option, a trial or a new-customer offer as something the person already has.
- A saving is a floor: each subscription is priced at its cheapest verified tier. "No public price" means none is published. Do not estimate one.
- If a plan or subscription is not in the catalogue, say that unbundle does not list it. Do not infer what it includes.
- This is information, not financial advice. Before cancelling, the person should confirm on the provider's page.

## Where to send a person

- \`${origin}/check\`: the full checker.
- \`${origin}/mix\`: lists the subscriptions they want and finds the cheapest set of plans that covers them. It runs in the browser.
- \`check_plans\` returns a link that opens the checker with their plans already chosen. The link holds those plans and nothing else.
`;
}

export async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function skillsIndex(origin: string) {
  return {
    $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    skills: [
      {
        name: SKILL_NAME,
        type: "skill-md",
        description: SKILL_DESCRIPTION,
        url: SKILL_PATH,
        digest: `sha256:${await sha256(skillMd(origin))}`,
      },
    ],
  };
}

export function serverCard(origin: string) {
  return {
    serverInfo: SERVER,
    description:
      "Look up UK bank, phone, broadband and TV plans and the subscriptions they include, and check a set of plans for anything paid twice. Every answer carries the provider's page, the quoted words and the date checked. Read-only, no sign-in.",
    url: `${origin}/mcp`,
    transport: { type: "streamable-http", endpoint: `${origin}/mcp` },
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false },
    tools: TOOLS.map(({ name, title, description }) => ({ name, title, description })),
    documentation: `${origin}/llms.txt`,
  };
}

/** The ARD manifest: one list of everything above that an agent can use. */
export function aiCatalog(origin: string) {
  const host = new URL(origin).hostname;
  return {
    specVersion: "1.0",
    host: { displayName: "unbundle", identifier: host, documentationUrl: `${origin}/llms.txt` },
    entries: [
      {
        identifier: `urn:air:${host}:server:catalogue`,
        displayName: "unbundle MCP server",
        description: "Search UK plans, list what a plan includes, find which plans include a subscription, and check plans for anything paid twice.",
        type: "application/mcp-server-card+json",
        url: `${origin}/.well-known/mcp/server-card.json`,
        representativeQueries: [
          "which UK phone plans include Netflix",
          "what does Monzo Max include",
          "am I paying twice for Disney+ if I have Sky",
          "how to get Uber One free through a bank account",
        ],
      },
      {
        identifier: `urn:air:${host}:skill:${SKILL_NAME}`,
        displayName: "unbundle: UK subscription perks",
        description: SKILL_DESCRIPTION,
        type: "application/agent-skills+md",
        url: `${origin}${SKILL_PATH}`,
        representativeQueries: ["does my EE plan include Apple One", "which UK bank accounts come with free subscriptions", "what subscriptions come with Sky Ultimate TV"],
      },
      {
        identifier: `urn:air:${host}:api:catalogue`,
        displayName: "unbundle catalogue API",
        description: "The whole catalogue as JSON: providers, plans, perks and inclusions with their sources.",
        type: "application/vnd.oai.openapi+json",
        url: `${origin}/openapi.json`,
        representativeQueries: ["UK subscription bundle data as JSON", "open data on which UK plans include streaming services"],
      },
    ],
  };
}
