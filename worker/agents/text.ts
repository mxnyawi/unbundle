/**
 * The catalogue in words, for AI agents: /llms.txt, /llms-full.txt, the
 * Markdown twin of each page, and the search results.
 *
 * Pure: a catalogue in, text out. Nothing here adds a fact. Every line about
 * a plan or a perk is read from the catalogue, with the page that proves it,
 * the words quoted from that page and the date it was checked.
 */
import type { Catalogue, Edge, Perk, Plan, ProviderKind } from "../../data/schema";
import { formatPence } from "../../src/lib/money";
import { alsoWith, planFacts, planPath, planPrice } from "../../src/lib/plan-page";
import { compareFacts } from "../../src/lib/compare";
import { serviceFacts } from "../../src/lib/service-page";
import { conditionsOf, isLive, nameOf, type Indexed } from "../../src/lib/reach";

export const SEARCH_INSTRUCTIONS =
  "Use this search API to find UK plans and the subscriptions they include, with keywords such as a plan, provider or subscription name, instead of crawling individual pages. Results are returned in Markdown.";
export const SEARCH_DOCS = "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/";

const KIND_HEADING: Record<ProviderKind, string> = {
  bank: "Bank accounts",
  mobile: "Phone plans",
  broadband: "Broadband",
  tv: "TV",
  delivery: "Delivery",
  retail: "Retail",
  membership: "Memberships",
  streaming: "Streaming",
};

const CONDITION: Record<string, string> = {
  paidDirect: "only when you pay for the plan yourself, not when it comes through another plan",
  annualBilling: "annual plan only",
  newCustomer: "new customers only",
  age18to24: "ages 18 to 24 only",
};

const counts = (c: Catalogue, today: string) =>
  `${c.providers.length} providers, ${c.plans.length} plans, ${c.perks.length} subscriptions and ${c.edges.filter((e) => isLive(e, today)).length} inclusions`;

export function perkPrice(perk: Perk): string {
  if (perk.directPriceMonthly == null) return "no public price on its own";
  return `${formatPence(perk.directPriceMonthly)} a month on its own${perk.directPlanName ? ` (${perk.directPlanName})` : ""}`;
}

/** How an inclusion applies, in plain words: the part a reader must not miss. */
export function edgeTerms(edge: Edge): string {
  const parts: string[] = [];
  if (edge.kind === "included") parts.push("included");
  if (edge.kind === "pickOne") parts.push(`one of a set: you pick ${edge.picks ?? 1} from the "${edge.group}" group`);
  if (edge.kind === "conditional") parts.push(conditionsOf(edge).map((c) => CONDITION[c] ?? "conditions apply").join("; "));
  if (edge.kind === "trial") parts.push(`trial only, ${edge.duration ?? "time-limited"}`);
  if (edge.expiresAt) parts.push(`offer ends ${edge.expiresAt}`);
  return parts.join("; ");
}

const tierOf = (edge: Edge) => (edge.tier ? ` (${edge.tier})` : "");
const proof = (x: { sourceUrl: string | null; quote?: string | undefined; checkedAt: string | null }) =>
  x.sourceUrl ? `${x.quote ? `"${x.quote}" ` : ""}<${x.sourceUrl}>${x.checkedAt ? `, checked ${x.checkedAt}` : ""}` : "no source page";

const providerOf = (ix: Indexed, plan: Plan) => ix.catalogue.providers.find((p) => p.id === plan.providerId);
const liveFrom = (ix: Indexed, id: string, today: string) =>
  (ix.outgoing.get(id) ?? []).map((i) => ix.catalogue.edges[i]!).filter((e) => isLive(e, today));
const liveTo = (ix: Indexed, id: string, today: string) =>
  (ix.incoming.get(id) ?? []).map((i) => ix.catalogue.edges[i]!).filter((e) => isLive(e, today));

/** One plan: its price and everything it includes, each line with its proof. */
export function planBlock(ix: Indexed, plan: Plan, today: string, heading = "###"): string {
  const provider = providerOf(ix, plan);
  const lines = [
    `${heading} ${plan.name}`,
    "",
    `- id: \`${plan.id}\``,
    `- Provider: ${provider?.name ?? plan.providerId}${provider ? ` (${provider.kind})` : ""}`,
    `- Price: ${planPrice(plan)}. Source: ${proof(plan)}`,
  ];
  if (plan.note) lines.push(`- Note: ${plan.note}`);
  const edges = liveFrom(ix, plan.id, today);
  if (edges.length === 0) return [...lines, "- Includes: nothing in this catalogue"].join("\n");
  lines.push("- Includes:");
  for (const e of edges) {
    lines.push(`  - ${nameOf(ix, e.to)}${tierOf(e)}: ${edgeTerms(e)}.${e.note ? ` ${e.note.replace(/\.$/, "")}.` : ""} Source: ${proof(e)}`);
    if (e.conditionQuote) lines.push(`    - The condition, in the provider's words: "${e.conditionQuote}"`);
  }
  return lines.join("\n");
}

/**
 * One subscription: what it costs alone and every plan that brings it. The
 * full catalogue leaves the proof off these lines, since each plan's own
 * entry above already carries it.
 */
export function perkBlock(ix: Indexed, id: string, today: string, heading = "###", withProof = true): string {
  const perk = ix.perks.get(id);
  const plan = ix.plans.get(id);
  const lines = [`${heading} ${nameOf(ix, id)}`, "", `- id: \`${id}\``];
  if (perk) lines.push(`- Price: ${perkPrice(perk)}.${perk.directPriceMonthly != null ? ` Source: ${proof(perk)}` : ""}`);
  else if (plan) lines.push(`- Price: ${planPrice(plan)}. Source: ${proof(plan)}`);
  const edges = liveTo(ix, id, today);
  if (edges.length === 0) return [...lines, "- Comes with: no plan in this catalogue"].join("\n");
  lines.push("- Comes with:");
  for (const e of edges) lines.push(`  - ${nameOf(ix, e.from)}${tierOf(e)}: ${edgeTerms(e)}.${withProof ? ` Source: ${proof(e)}` : ""}`);
  return lines.join("\n");
}

const HOW_TO_READ = `## How to read an inclusion

- **included**: you have it for as long as you pay for the plan.
- **one of a set**: the plan lets you pick from a group. You get only what you pick, not the whole group.
- **conditional**: it applies only when the stated condition holds, such as an annual plan or an age range.
- **new customers only**: it applies only if you have no plan for that subscription today.
- **trial only**: free for a limited time. unbundle shows it and never counts it as a saving.

Prices are UK prices in pounds. A subscription is priced at its cheapest verified tier, so any saving is a floor. "No public price" means the provider does not publish one: unbundle never guesses.

When you repeat a claim, give its source page and the date it was checked. Plans change; the catalogue says what the provider's page said on that date.`;

function agentLinks(origin: string): string {
  return `## For agents

- [Full catalogue as Markdown](${origin}/llms-full.txt): every plan, what it includes and the proof for each line
- [Search](${origin}/.well-known/search?q=netflix): \`GET /.well-known/search?q={query}\` returns matching plans and subscriptions as Markdown
- [Catalogue as JSON](${origin}/api/catalogue): the same data, structured. [OpenAPI description](${origin}/openapi.json)
- [MCP server](${origin}/mcp): Streamable HTTP, no sign-in. Tools to search, to list what a plan includes, to find which plans include a subscription, and to check a set of plans for anything paid twice
- [Agent skill](${origin}/.well-known/agent-skills/index.json): how to answer "what does my plan include?" from this data
- Any page here returns Markdown when asked with \`Accept: text/markdown\``;
}

function pages(origin: string): string {
  return `## Pages

- [Quick check](${origin}/): tap what you pay for and see what it already includes
- [All plans](${origin}/plans): every plan, each with a page of its own at \`/plans/{id}\`: what it includes, the proof and what it is worth. \`/with/{id}\` is the other way round: every plan that includes one subscription, such as [Netflix](${origin}/with/netflix). \`/compare/{one}-vs-{other}\` puts two plans side by side, such as [EE All Rounder vs EE Full Works](${origin}/compare/ee-all-rounder-vs-ee-full-works)
- [Full checker](${origin}/check): every plan, membership and subscription as a graph, with anything you get twice marked
- [Cheapest mix](${origin}/mix): list the subscriptions you want and get the cheapest set of plans that covers them all. This runs in the browser
- [Data freshness](${origin}/status): every source page, when it was last read and what changed`;
}

function intro(c: Catalogue, today: string): string {
  return `> See which UK subscriptions you already get free through the plans you pay for, and where you pay twice. Free, no sign-up, no bank linking.

unbundle is a catalogue of UK bank accounts, phone, broadband and TV plans and memberships, and the subscriptions each one includes. Every inclusion carries the provider's own page that states it, the exact words quoted from that page and the date it was last checked. A scheduled job re-reads every source page and corrects or takes down claims that change.

It holds ${counts(c, today)}. The data was last updated on ${c.updatedAt}. It covers the UK only.

The catalogue is open data (CC BY 4.0). Selections stay in the visitor's browser: there are no accounts, no cookies and no tracking.`;
}

export function llmsTxt(c: Catalogue, origin: string, today: string): string {
  return ["# unbundle", intro(c, today), agentLinks(origin), pages(origin), HOW_TO_READ].join("\n\n") + "\n";
}

function byKind(ix: Indexed): [ProviderKind, Plan[]][] {
  const kinds = Object.keys(KIND_HEADING) as ProviderKind[];
  return kinds
    .map((kind) => [kind, ix.catalogue.plans.filter((p) => providerOf(ix, p)?.kind === kind)] as [ProviderKind, Plan[]])
    .filter(([, plans]) => plans.length > 0);
}

/** Everything: each plan with its inclusions, then each subscription with the plans that bring it. */
export function llmsFullTxt(ix: Indexed, origin: string, today: string): string {
  const c = ix.catalogue;
  const targets = [...new Set(c.edges.filter((e) => isLive(e, today)).map((e) => e.to))];
  const subscriptions = [...new Set([...c.perks.map((p) => p.id), ...targets])];
  return (
    [
      "# unbundle: the full catalogue",
      intro(c, today),
      HOW_TO_READ,
      "## Plans, by kind",
      ...byKind(ix).flatMap(([kind, plans]) => [`### ${KIND_HEADING[kind]}`, ...plans.map((p) => planBlock(ix, p, today, "####"))]),
      "## Subscriptions, and the plans that include them",
      "The source page, quote and checked date for each line are in the plan's entry above.",
      ...subscriptions.map((id) => perkBlock(ix, id, today, "###", false)),
      agentLinks(origin),
      pages(origin),
    ].join("\n\n") + "\n"
  );
}

/** The front matter that tells an agent reading a Markdown page where the search is. */
function frontMatter(title: string, origin: string): string {
  return [
    "---",
    `title: ${JSON.stringify(title)}`,
    "agent:",
    `  instructions: ${JSON.stringify(SEARCH_INSTRUCTIONS)}`,
    `  endpoint: ${JSON.stringify(`${origin}/.well-known/search?q={query}`)}`,
    '  method: "GET"',
    `  documentation: ${JSON.stringify(SEARCH_DOCS)}`,
    "---",
  ].join("\n");
}

/** Each plan on one line with the names of what it brings. The proof is in /llms-full.txt. */
function planList(ix: Indexed, today: string): string {
  return byKind(ix)
    .flatMap(([kind, plans]) => [
      `### ${KIND_HEADING[kind]}`,
      plans
        .map((p) => {
          const gets = liveFrom(ix, p.id, today).map((e) => `${nameOf(ix, e.to)}${tierOf(e)}${e.kind === "included" ? "" : ` [${edgeTerms(e)}]`}`);
          return `- **${p.name}** (${planPrice(p)}): ${gets.length ? gets.join("; ") : "nothing in this catalogue"}`;
        })
        .join("\n"),
    ])
    .join("\n\n");
}

export type PageName = "home" | "check" | "mix" | "plans";

const PAGE: Record<PageName, { title: string; lead: string }> = {
  home: {
    title: "unbundle: stop paying twice for subscriptions",
    lead: "Are you paying for something twice? Tap what you pay for. We'll show what's already included, and what you can cancel.",
  },
  check: {
    title: "See what you get free · unbundle",
    lead: "Tap the UK plans you pay for. See every subscription they already include, and where you pay twice.",
  },
  plans: {
    title: "What does your plan include? · unbundle",
    lead: "Every UK plan in the catalogue and the subscriptions it includes. Each plan has a page of its own at /plans/{id}, which also answers in Markdown.",
  },
  mix: {
    title: "Find the cheapest mix · unbundle",
    lead: "List the subscriptions you want. unbundle finds the cheapest set of plans that covers all of them, counting what you already pay for as free. The search runs in the browser on this page.",
  },
};

/** What a page says, for a reader that asked for Markdown instead of the app. */
export function pageMarkdown(page: PageName, ix: Indexed, origin: string, today: string): string {
  const { title, lead } = PAGE[page];
  return (
    [
      frontMatter(title, origin),
      `# ${title}`,
      lead,
      intro(ix.catalogue, today),
      "## Plans and what they include",
      `Each line has its source page, quote and checked date in the [full catalogue](${origin}/llms-full.txt).`,
      planList(ix, today),
      HOW_TO_READ,
      agentLinks(origin),
      pages(origin),
    ].join("\n\n") + "\n"
  );
}

/** One plan's page: the question, its answer, the proof, and the other plans that bring the same things. */
export function planPageMarkdown(ix: Indexed, id: string, origin: string, today: string): string | null {
  const facts = planFacts(ix, id, today);
  if (!facts) return null;
  const also = facts.items.flatMap((i) => {
    const plans = alsoWith(ix, i.id, id, today);
    return plans.length ? [`- ${i.name}: ${plans.map((p) => `[${p.name}](${origin}${planPath(p.id)})`).join(", ")}`] : [];
  });
  return (
    [
      frontMatter(facts.question, origin),
      `# ${facts.question}`,
      facts.answer,
      planBlock(ix, facts.plan, today, "##"),
      ...(also.length ? ["## Other plans that bring the same things", also.join("\n")] : []),
      HOW_TO_READ,
      agentLinks(origin),
    ].join("\n\n") + "\n"
  );
}

/** One subscription's page: the question, its answer and every plan that brings it, with the proof. */
export function servicePageMarkdown(ix: Indexed, id: string, origin: string, today: string): string | null {
  const facts = serviceFacts(ix, id, today);
  if (!facts) return null;
  const through = facts.through.map((t) => `- Through ${t.via.name}: ${t.from.map((p) => `[${p.name}](${origin}${planPath(p.id)})`).join(", ")}`);
  return (
    [
      frontMatter(facts.question, origin),
      `# ${facts.question}`,
      [facts.answer, facts.alone].filter(Boolean).join(" "),
      perkBlock(ix, id, today, "##"),
      ...(through.length ? ["## Inside another plan", through.join("\n")] : []),
      HOW_TO_READ,
      agentLinks(origin),
    ].join("\n\n") + "\n"
  );
}

/** Two plans side by side: the difference in a few sentences, then each plan with its proof. */
export function comparePageMarkdown(ix: Indexed, slug: string, origin: string, today: string): string | null {
  const facts = compareFacts(ix, slug, today);
  if (!facts) return null;
  return (
    [
      frontMatter(facts.title, origin),
      `# ${facts.title}`,
      facts.answer,
      ...facts.plans.map((f) => planBlock(ix, f.plan, today, "##")),
      HOW_TO_READ,
      agentLinks(origin),
    ].join("\n\n") + "\n"
  );
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9+]+/).filter(Boolean);

/**
 * How well some text answers a query: every query word must appear, and a
 * word that starts a name counts for more than one found inside it.
 */
function score(query: string[], ...fields: string[]): number {
  const text = fields.map((f) => words(f));
  let total = 0;
  for (const q of query) {
    let best = 0;
    text.forEach((field, i) => {
      const weight = fields.length - i;
      if (field.includes(q)) best = Math.max(best, 4 * weight);
      else if (field.some((w) => w.startsWith(q))) best = Math.max(best, 2 * weight);
      else if (field.some((w) => w.includes(q))) best = Math.max(best, weight);
    });
    if (best === 0) return 0;
    total += best;
  }
  return total;
}

export interface Hit {
  id: string;
  kind: "plan" | "subscription";
  score: number;
}

export const MAX_QUERY = 200;
const MAX_HITS = 8;

/** Plans and subscriptions that match, best first. A plan is found by its own name, its provider or its kind. */
export function search(ix: Indexed, q: string, today: string): Hit[] {
  const query = words(q.slice(0, MAX_QUERY));
  if (query.length === 0) return [];
  const hits: Hit[] = [];
  for (const plan of ix.catalogue.plans) {
    const provider = providerOf(ix, plan);
    const s = score(query, `${plan.name} ${plan.id}`, provider?.name ?? "", provider ? `${provider.kind} ${KIND_HEADING[provider.kind]}` : "");
    if (s > 0) hits.push({ id: plan.id, kind: "plan", score: s });
  }
  for (const perk of ix.catalogue.perks) {
    const s = score(query, `${perk.name} ${perk.id}`, perk.directPlanName ?? "");
    // A subscription with no plan behind it today answers nothing.
    if (s > 0 && liveTo(ix, perk.id, today).length > 0) hits.push({ id: perk.id, kind: "subscription", score: s + 1 });
  }
  return hits.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, MAX_HITS);
}

export function searchMarkdown(ix: Indexed, q: string, origin: string, today: string): string {
  const shown = q.slice(0, MAX_QUERY).replace(/["\r\n]/g, " ").trim();
  const hits = search(ix, q, today);
  const head = `# Search results for: "${shown}"`;
  if (hits.length === 0) {
    return `${head}\n\nNothing in the catalogue matches. Search by the name of a plan (EE, Monzo, Sky), a kind of plan (bank, mobile, tv) or a subscription (Netflix, Disney+, Uber One). The [full catalogue](${origin}/llms-full.txt) lists everything.\n`;
  }
  const blocks = hits.map((h) => (h.kind === "plan" ? planBlock(ix, ix.plans.get(h.id)!, today, "##") : perkBlock(ix, h.id, today, "##")));
  return [head, `${hits.length} ${hits.length === 1 ? "result" : "results"} from unbundle's catalogue of UK plans, last updated ${ix.catalogue.updatedAt}.`, ...blocks, HOW_TO_READ].join("\n\n") + "\n";
}

/**
 * Does this request prefer Markdown to HTML? Only when it names text/markdown
 * itself: a browser's "text/html, ..., *\/*" always gets the page.
 */
export function wantsMarkdown(accept: string | null | undefined): boolean {
  if (!accept) return false;
  let markdown = 0;
  let html = 0;
  let markdownAt = -1;
  let htmlAt = -1;
  accept.split(",").forEach((part, at) => {
    const [type, ...params] = part.trim().toLowerCase().split(";").map((s) => s.trim());
    const qParam = params.find((p) => p.startsWith("q="));
    const q = qParam ? Number(qParam.slice(2)) : 1;
    const weight = Number.isFinite(q) ? Math.min(Math.max(q, 0), 1) : 0;
    if (type === "text/markdown") [markdown, markdownAt] = [weight, at];
    if (type === "text/html") [html, htmlAt] = [weight, at];
  });
  if (markdown === 0) return false;
  return markdown > html || (markdown === html && markdownAt < htmlAt);
}

/** A rough token count for the x-markdown-tokens header: about four characters to a token. */
export const tokensOf = (text: string) => Math.ceil(text.length / 4);
