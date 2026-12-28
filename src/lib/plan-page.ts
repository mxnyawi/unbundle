/**
 * What a plan's own page says: /plans/<id>, "What does Sky Ultimate TV
 * include?". Pure, so the Worker (which writes the page for search engines),
 * the browser and the tests all get the same words from the same catalogue.
 *
 * What the plan brings comes from reach(), so chains, choices and conditions
 * are the engine's. Every word about a price or a perk is the catalogue's.
 */
import type { Condition, Edge, Plan, Provider, ProviderKind } from "../../data/schema";
import { groupOf, type GroupId } from "./groups";
import { formatPence } from "./money";
import { conditionsOf, isLive, monthlyPriceOf, nameOf, reach, type EdgeResult, type Indexed, type ReachResult } from "./reach";

const KIND: Record<ProviderKind, string> = {
  bank: "Bank account",
  mobile: "Phone plan",
  broadband: "Broadband plan",
  tv: "TV plan",
  delivery: "Membership",
  retail: "Membership",
  membership: "Membership",
  streaming: "Subscription",
};

const NONE: ReadonlySet<string> = new Set();

export interface PlanItem {
  id: string;
  name: string;
  /** The inclusion itself, as reach() sees it when you pay for this plan alone. */
  result: EdgeResult;
  /** On, or one you could pick: paying for it as well can be a double. */
  counts: boolean;
  /** What it costs on its own each month, in pence, or null. */
  price: number | null;
  /** What it brings in turn: Apple One brings Apple Music and Apple TV. */
  brings: string[];
}

export interface PlanFacts {
  plan: Plan;
  provider: Provider | undefined;
  /** "TV plan" */
  kind: string;
  group: GroupId;
  items: PlanItem[];
  /** The question people search for, and its answer in a sentence or two. */
  question: string;
  answer: string;
  /** What reach() says when this plan is all you pay for. */
  alone: ReachResult;
  /** By how much the included value beats the plan's own price, in pence. Null unless it surely does. */
  ahead: number | null;
  /** The same provider's other plans. */
  siblings: Plan[];
}

export function list(names: readonly string[], word = "and"): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} ${word} ${names.at(-1)}`;
}

/** "£5.00 a month" and, where sold yearly, "£95.00 a year". */
export function planPrice(plan: Pick<Plan, "priceMonthly" | "priceAnnual">): string {
  const parts: string[] = [];
  if (plan.priceMonthly != null) parts.push(`${formatPence(plan.priceMonthly)} a month`);
  if (plan.priceAnnual != null) parts.push(`${formatPence(plan.priceAnnual)} a year`);
  return parts.length ? parts.join(", or ") : "no public price";
}

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
export const inWords = (n: number) => NUMBERS[n] ?? String(n);

/** Kinds of cover and the railcard are not brand names: "includes travel insurance". */
export const COMMON: Readonly<Record<string, string>> = {
  "breakdown-cover": "breakdown cover",
  "phone-insurance": "phone insurance",
  "travel-insurance": "travel insurance",
  railcard: "a railcard",
  "greggs-treat": "Greggs treats",
  "cinema-tickets": "Vue cinema tickets",
};
const midSentence = (i: PlanItem) => COMMON[i.id] ?? i.name;

export const IF: Record<Condition, string> = {
  annualBilling: "on the annual plan",
  paidDirect: "if you pay for it yourself",
  newCustomer: "if you're new to it",
  age18to24: "if you're 18 to 24",
};

/** One sentence for each way a plan can bring something, so a choice or a trial never reads as a promise. */
function sentences(plan: Plan, items: readonly PlanItem[]): string[] {
  const out: string[] = [];
  const names = (of: readonly PlanItem[]) => [...new Set(of.map(midSentence))];
  // Only the first sentence says the plan's name. "Vodafone Together, 3+ lines" closes its own comma.
  const it = () => (out.length > 0 ? "It" : plan.name.includes(",") ? `${plan.name},` : plan.name);
  const groupBy = (of: readonly PlanItem[], key: (i: PlanItem) => string) => {
    const groups = new Map<string, PlanItem[]>();
    for (const i of of) groups.set(key(i), [...(groups.get(key(i)) ?? []), i]);
    return [...groups];
  };

  const held = items.filter((i) => i.result.state === "active");
  if (held.length > 0) out.push(`${it()} includes ${list(names(held))}.`);

  const picks = items.filter((i) => i.result.edge.kind === "pickOne");
  for (const [, g] of groupBy(picks, (i) => i.result.edge.group ?? "")) {
    out.push(`${it()} lets you pick ${inWords(g[0]!.result.edge.picks ?? 1)} of ${list(names(g), "or")}.`);
  }

  const trials = items.filter((i) => i.result.edge.kind === "trial");
  for (const [duration, g] of groupBy(trials, (i) => i.result.edge.duration ?? "")) {
    const either = g.length > 1 && g.every((i) => i.result.edge.note?.startsWith("Pick one"));
    out.push(`${it()} gives you ${list(names(g), either ? "or" : "and")} free for ${duration ? `up to ${duration}` : "a limited time"}.`);
  }

  const conditional = items.filter((i) => i.result.edge.kind === "conditional" && i.result.state !== "active");
  for (const [terms, g] of groupBy(conditional, (i) => conditionsOf(i.result.edge).map((c) => IF[c]).join(", "))) {
    out.push(`${it()} can bring ${list(names(g))} ${terms || "if you meet the provider's conditions"}.`);
  }
  return out;
}

export function planFacts(ix: Indexed, id: string, today: string): PlanFacts | null {
  const plan = ix.plans.get(id);
  if (!plan) return null;
  const alone = reach(ix, { paid: [id], annual: [] }, today);
  const provider = ix.catalogue.providers.find((p) => p.id === plan.providerId);

  const RANK = { active: 0, option: 1, trial: 2, blocked: 3, off: 4 } as const;
  const items: PlanItem[] = (ix.outgoing.get(id) ?? [])
    .map((i) => alone.edges[i]!)
    .filter((r) => isLive(r.edge, today))
    .map((r) => ({
      id: r.edge.to,
      name: nameOf(ix, r.edge.to),
      result: r,
      counts: r.state === "active" || r.state === "option",
      price: monthlyPriceOf(ix, r.edge.to, NONE),
      brings: (ix.outgoing.get(r.edge.to) ?? [])
        .map((i) => alone.edges[i]!)
        .filter((c) => c.state === "active" || c.state === "option")
        .map((c) => nameOf(ix, c.edge.to)),
    }))
    .sort((a, b) => RANK[a.result.state] - RANK[b.result.state] || (b.price ?? -1) - (a.price ?? -1) || a.name.localeCompare(b.name));

  const said = sentences(plan, items);
  const answer = said.length > 0 ? said.join(" ") : `We haven't found anything ${plan.name} includes.`;

  // Only plain inclusions, against a price we know: anything else would be a guess.
  const plain = items.length > 0 && items.every((i) => i.result.state === "active");
  const ahead = plain && plan.priceMonthly != null && plan.priceMonthly > 0 ? alone.includedValue - plan.priceMonthly : 0;

  return {
    plan,
    provider,
    // The one card among the bank accounts says so in its note.
    kind: plan.note === "Credit card" ? plan.note : provider ? KIND[provider.kind] : "Plan",
    group: groupOf(ix, id),
    items,
    question: `What does ${plan.name} include?`,
    answer,
    alone,
    ahead: ahead > 0 ? ahead : null,
    siblings: ix.catalogue.plans.filter((p) => p.providerId === plan.providerId && p.id !== id),
  };
}

/** Other plans that bring the same thing, for "you can also get it with". */
export function alsoWith(ix: Indexed, itemId: string, planId: string, today: string): Plan[] {
  const from = (ix.incoming.get(itemId) ?? [])
    .map((i) => ix.catalogue.edges[i]!)
    .filter((e) => e.from !== planId && isLive(e, today))
    .map((e) => ix.plans.get(e.from))
    .filter((p): p is Plan => p !== undefined);
  return [...new Set(from)];
}

/** What one plan brings, in a few words: "5 included", "Pick 1 of 4", "5 offers". */
export function gist(edges: readonly Edge[]): string {
  const included = edges.filter((e) => e.kind === "included").length;
  const picks = edges.filter((e) => e.kind === "pickOne");
  const other = edges.filter((e) => e.kind === "trial" || e.kind === "conditional").length;
  const parts: string[] = [];
  if (included > 0) parts.push(`${included} included`);
  for (const group of new Set(picks.map((e) => e.group))) {
    const of = picks.filter((e) => e.group === group);
    parts.push(`${parts.length ? "pick" : "Pick"} ${of[0]!.picks ?? 1} of ${of.length}`);
  }
  if (other > 0) parts.push(`${other} ${other === 1 ? "offer" : "offers"}`);
  return parts.join(", ") || "Nothing found yet";
}

/** The live inclusions of a plan, straight from the catalogue. */
export function edgesOf(ix: Indexed, id: string, today: string): Edge[] {
  return (ix.outgoing.get(id) ?? []).map((i) => ix.catalogue.edges[i]!).filter((e) => isLive(e, today));
}

export const planPath = (id: string) => `/plans/${id}`;
/** The plan a path asks for, listed or not: "/plans/monzo-max" gives "monzo-max", "/plans" gives "". Null for any other page. */
export function planIdOf(path: string): string | null {
  const m = path.match(/^\/plans(?:\/([^/]*))?\/?$/);
  return m ? (m[1] ?? "") : null;
}
