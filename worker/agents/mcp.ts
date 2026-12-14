/**
 * A small MCP server over the catalogue (Streamable HTTP, JSON responses, no
 * sessions, no sign-in). Read-only: every tool answers from the catalogue
 * being served, through reach(), with the proof for each line.
 *
 * Pure: a JSON-RPC message in, a reply out. worker/agents/routes.ts does the HTTP.
 */
import { formatPence } from "../../src/lib/money";
import { nameOf, reach, type Indexed, type Selection } from "../../src/lib/reach";
import { encodeSelection } from "../../src/lib/state";
import { edgeTerms, perkBlock, planBlock, searchMarkdown } from "./text";

/** Newest first. A client that asks for one of these gets it; any other gets the newest. */
export const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];

export interface Context {
  ix: Indexed;
  origin: string;
  today: string;
  server: { name: string; title: string; version: string };
}

interface Tool {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: true; openWorldHint: false };
  run(args: Record<string, unknown>, ctx: Context): ToolResult;
}

interface ToolResult {
  content: { type: "text"; text: string }[];
  isError?: true;
}

const text = (t: string): ToolResult => ({ content: [{ type: "text", text: t }] });
const failed = (t: string): ToolResult => ({ content: [{ type: "text", text: t }], isError: true });
const annotations = { readOnlyHint: true, openWorldHint: false } as const;

const MAX_ITEMS = 60;
const NAMES = "the name or id of a plan or subscription, e.g. \"Sky Ultimate TV\" or \"netflix\"";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+]+/g, " ").trim();

/**
 * The id a person means by a name. An exact id or name wins; otherwise the
 * name must point at one thing only, so a vague word never picks a plan for them.
 */
export function resolve(ix: Indexed, wanted: string): { id: string } | { candidates: string[] } {
  const all = [...ix.catalogue.plans, ...ix.catalogue.perks];
  const w = norm(wanted);
  if (!w) return { candidates: [] };
  const exact = all.filter((x) => x.id === wanted.trim().toLowerCase() || norm(x.name) === w);
  if (exact.length >= 1) return { id: exact[0]!.id };
  const partial = all.filter((x) => norm(x.name).includes(w) || norm(x.id).includes(w));
  if (partial.length === 1) return { id: partial[0]!.id };
  return { candidates: partial.slice(0, 8).map((x) => `${x.name} (${x.id})`) };
}

function unknown(wanted: string, candidates: string[]): string {
  return candidates.length
    ? `"${wanted}" could mean: ${candidates.join("; ")}. Ask again with one of these ids.`
    : `"${wanted}" is not in unbundle's catalogue. Use the search tool to see what is listed. Do not guess what an unlisted plan includes.`;
}

const strings = (v: unknown): string[] | null =>
  v === undefined ? [] : Array.isArray(v) && v.length <= MAX_ITEMS && v.every((x) => typeof x === "string" && x.length <= 120) ? (v as string[]) : null;

function resolveAll(ix: Indexed, names: string[]): { ids: string[]; problems: string[] } {
  const ids: string[] = [];
  const problems: string[] = [];
  for (const name of names) {
    const r = resolve(ix, name);
    if ("id" in r) ids.push(r.id);
    else problems.push(unknown(name, r.candidates));
  }
  return { ids: [...new Set(ids)], problems };
}

function checkPlans(args: Record<string, unknown>, ctx: Context): ToolResult {
  const { ix, today } = ctx;
  const paidNames = strings(args.paid);
  const annualNames = strings(args.annual);
  const newNames = strings(args.newTo);
  if (!paidNames || !annualNames || !newNames) return failed(`paid, annual and newTo must be lists of at most ${MAX_ITEMS} names.`);
  if (paidNames.length === 0) return failed("Give at least one thing the person pays for, in paid.");
  const paid = resolveAll(ix, paidNames);
  const annual = resolveAll(ix, annualNames);
  const newTo = resolveAll(ix, newNames);
  const problems = [...paid.problems, ...annual.problems, ...newTo.problems];
  if (problems.length) return failed(problems.join("\n"));

  const selection: Selection = {
    paid: paid.ids,
    annual: annual.ids.filter((id) => paid.ids.includes(id)),
    ...(args.age18to24 === true ? { age18to24: true } : {}),
    ...(newTo.ids.length ? { newTo: newTo.ids } : {}),
  };
  const result = reach(ix, selection, today);
  const nodes = [...result.nodes.values()];
  const price = (pence: number | null) => (pence == null ? "no public price" : `${formatPence(pence)} a month`);
  const lines = ["# What these plans include", "", "## Paid for", ...nodes.filter((n) => n.paid).map((n) => `- ${n.name}: ${price(n.monthlyPrice)}`)];

  const got = (state: string) =>
    nodes.flatMap((n) => n.via.filter((v) => v.state === state).map((v) => ({ n, v })));
  const line = ({ n, v }: ReturnType<typeof got>[number]) =>
    `- ${n.name}${v.edge.tier ? ` (${v.edge.tier})` : ""}, through ${nameOf(ix, v.edge.from)}: ${v.reason ?? edgeTerms(v.edge)}. Source: "${v.edge.quote}" <${v.edge.sourceUrl}>, checked ${v.edge.checkedAt}`;
  const section = (title: string, state: string, note?: string) => {
    const items = got(state);
    if (items.length) lines.push("", `## ${title}`, ...(note ? [note, ""] : []), ...items.map(line));
  };
  section("Already included", "active");
  section("Yours if you pick it", "option", "Each of these is one choice from a set. They get only what they pick.");
  section("Shown, not counted", "trial", "Trials and new-customer offers. Do not count these as something they already have.");
  section("Not available to them", "blocked");

  lines.push("", "## Paid for twice");
  if (result.overlaps.length === 0) lines.push("Nothing: none of what they pay for on its own also comes through one of their plans.");
  for (const o of result.overlaps) {
    lines.push(`- ${o.name}: they have it ${o.count} times.${o.paid ? (o.monthlyPrice == null ? " They pay for it directly; it has no public price." : ` Paying for it directly costs ${formatPence(o.monthlyPrice)} a month they could stop paying.`) : ""}`);
  }
  lines.push(
    "",
    `**They could stop paying ${formatPence(result.saving)} a month** (${formatPence(result.saving * 12)} a year). This is a floor: each subscription is priced at its cheapest verified tier.`,
    "",
    `See it drawn: ${ctx.origin}/s/${encodeSelection(selection)} (the link holds these plans and nothing else).`,
    "Before they cancel anything, they should confirm on the provider's page: plans change.",
  );
  return text(lines.join("\n"));
}

export const TOOLS: Tool[] = [
  {
    name: "search",
    title: "Search plans and subscriptions",
    description:
      "Search unbundle's catalogue of UK bank accounts, phone, broadband and TV plans, memberships and subscriptions by name, provider or kind (bank, mobile, tv). Returns each match with its price, what it includes or which plans include it, and the provider's page as proof. Start here to find the right name or id.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string", minLength: 1, maxLength: 200, description: "Keywords, e.g. \"netflix\", \"EE\", \"bank\"." } },
      required: ["query"],
      additionalProperties: false,
    },
    annotations,
    run: (args, ctx) =>
      typeof args.query === "string" && args.query.trim() ? text(searchMarkdown(ctx.ix, args.query, ctx.origin, ctx.today)) : failed("Give a query."),
  },
  {
    name: "get_plan",
    title: "What a plan includes",
    description:
      "Everything one UK plan or membership includes: its price and each subscription it brings, saying whether it is included, one of a set to pick from, conditional or a trial, with the provider's page, the quoted words and the date checked.",
    inputSchema: {
      type: "object",
      properties: { plan: { type: "string", minLength: 1, maxLength: 120, description: `The plan: ${NAMES}.` } },
      required: ["plan"],
      additionalProperties: false,
    },
    annotations,
    run(args, ctx) {
      if (typeof args.plan !== "string") return failed("Give a plan.");
      const r = resolve(ctx.ix, args.plan);
      if (!("id" in r)) return failed(unknown(args.plan, r.candidates));
      const plan = ctx.ix.plans.get(r.id);
      return plan ? text(planBlock(ctx.ix, plan, ctx.today, "#")) : failed(`${nameOf(ctx.ix, r.id)} is a subscription, not a plan. Use find_plans_including to see which plans include it.`);
    },
  },
  {
    name: "find_plans_including",
    title: "Which plans include a subscription",
    description:
      "Every UK plan that brings a given subscription (for example Netflix, Disney+ or Uber One), what the subscription costs on its own, and how each plan includes it: included, one of a set, conditional or a trial, with the proof for each.",
    inputSchema: {
      type: "object",
      properties: { subscription: { type: "string", minLength: 1, maxLength: 120, description: `The subscription: ${NAMES}.` } },
      required: ["subscription"],
      additionalProperties: false,
    },
    annotations,
    run(args, ctx) {
      if (typeof args.subscription !== "string") return failed("Give a subscription.");
      const r = resolve(ctx.ix, args.subscription);
      return "id" in r ? text(perkBlock(ctx.ix, r.id, ctx.today, "#")) : failed(unknown(args.subscription, r.candidates));
    },
  },
  {
    name: "check_plans",
    title: "Check plans for anything paid twice",
    description:
      "Given everything a person in the UK pays for (plans, memberships and subscriptions bought on their own), returns what those plans already include, what they pay for twice and how much a month they could stop paying, with the proof and a link that shows it drawn. The same calculation as the site's checker. Nothing is stored.",
    inputSchema: {
      type: "object",
      properties: {
        paid: { type: "array", minItems: 1, maxItems: MAX_ITEMS, items: { type: "string" }, description: `Everything they pay for themselves. Each item is ${NAMES}.` },
        annual: { type: "array", maxItems: MAX_ITEMS, items: { type: "string" }, description: "Which of those are billed yearly. Some perks apply to annual plans only." },
        age18to24: { type: "boolean", description: "True if the person is aged 18 to 24. Some perks are for that age range only." },
        newTo: { type: "array", maxItems: MAX_ITEMS, items: { type: "string" }, description: "Subscriptions they have no plan for today, so new-customer offers on them count." },
      },
      required: ["paid"],
      additionalProperties: false,
    },
    annotations,
    run: checkPlans,
  },
];

const INSTRUCTIONS =
  "unbundle lists UK plans and the subscriptions they include. Use search to find the right name, then get_plan, find_plans_including or check_plans. Give the source page and the checked date with every claim. Never present a pick-one option, a trial or a new-customer offer as something a person already has, and never guess what an unlisted plan includes.";

type Id = string | number | null;
const reply = (id: Id, result: unknown) => ({ jsonrpc: "2.0" as const, id, result });
export const rpcError = (id: Id, code: number, message: string) => ({ jsonrpc: "2.0" as const, id, error: { code, message } });

/** One JSON-RPC message. Returns null for a notification, which gets no reply. */
export function handleRpc(message: unknown, ctx: Context): ReturnType<typeof reply> | ReturnType<typeof rpcError> | null {
  const m = message as { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown } | null;
  if (!m || typeof m !== "object" || Array.isArray(m) || m.jsonrpc !== "2.0" || typeof m.method !== "string") {
    return rpcError(null, -32600, "Not a JSON-RPC 2.0 request.");
  }
  const hasId = typeof m.id === "string" || typeof m.id === "number";
  if (!hasId) return m.id === undefined ? null : rpcError(null, -32600, "The id must be a string or a number.");
  const id = m.id as string | number;
  const params = (m.params && typeof m.params === "object" ? m.params : {}) as Record<string, unknown>;

  switch (m.method) {
    case "initialize": {
      const asked = params.protocolVersion;
      return reply(id, {
        protocolVersion: typeof asked === "string" && PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: ctx.server,
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return reply(id, {});
    case "tools/list":
      return reply(id, { tools: TOOLS.map(({ run: _run, ...tool }) => tool) });
    case "tools/call": {
      const tool = TOOLS.find((t) => t.name === params.name);
      if (!tool) return rpcError(id, -32602, `Unknown tool: ${String(params.name)}`);
      const args = (params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments) ? params.arguments : {}) as Record<string, unknown>;
      return reply(id, tool.run(args, ctx));
    }
    default:
      return rpcError(id, -32601, `Method not found: ${m.method}`);
  }
}
