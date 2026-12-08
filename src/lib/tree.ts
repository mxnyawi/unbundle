/**
 * tree: a reach result, arranged for the phone layout.
 *
 * Pure. It never decides what is reached: every state comes from reach().
 * It only arranges what reach() found into short trees the phone can draw
 * without crossing lines: one card per plan you pay for, with the chains it
 * passes on nested under it, and, for each double, the routes that bring it.
 */
import { conditionsOf, nameOf, type EdgeResult, type Indexed, type ReachResult } from "./reach";

export interface Branch {
  kind: "branch";
  edge: EdgeResult;
  /** The item this edge brings (edge.edge.to). */
  id: string;
  /** False when this route does not give the item (a condition is not met). */
  applies: boolean;
  /** Plain words for anything that is not a plain inclusion, or null. */
  note: string | null;
  /** What a membership reached here passes on in turn. */
  children: Item[];
}

/** A "pick one" group: its options sit under one line that says so. */
export interface Choice {
  kind: "choice";
  key: string;
  /** e.g. "Pick one of 4". */
  label: string;
  applies: boolean;
  options: Branch[];
}

export type Item = Branch | Choice;

export interface SourceCard {
  /** A plan you pay for. */
  id: string;
  items: Item[];
}

export interface Route {
  /** The plan the item comes from, or null when you pay for it yourself. */
  from: string | null;
  /** When `from` is itself free, the plan that brings it. */
  through: string | null;
  edge: EdgeResult | null;
}

const RANK: Record<EdgeResult["state"], number> = { active: 0, option: 1, trial: 2, blocked: 3, off: 4 };
const MAX_DEPTH = 3;
const WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

/** Conditions about how the parent is paid: they hold only on the parent's own card. */
const OWN_PAYMENT = new Set(["paidDirect", "annualBilling"]);

function conditionNote(r: EdgeResult): string | null {
  const conditions = conditionsOf(r.edge);
  // While an offer is waiting on "new to it", that is the note that matters.
  const c = r.state === "trial" && conditions.includes("newCustomer") ? "newCustomer" : conditions[0];
  switch (c) {
    case "newCustomer":
      return "New customers only";
    case "age18to24":
      return "Ages 18 to 24 only";
    case "paidDirect":
      return "Only when paid for directly";
    case "annualBilling":
      return "Yearly billing only";
    default:
      return null;
  }
}

export function choiceLabel(ix: Indexed, r: EdgeResult): string {
  const size = ix.catalogue.edges.filter((e) => e.from === r.edge.from && e.group === r.edge.group).length;
  const picks = r.edge.picks ?? 1;
  return `Pick ${WORDS[picks] ?? picks} of ${size}`;
}

/** Plain words for a trial, a condition or a tier; a "pick one" group says its own. */
export function noteFor(r: EdgeResult, nested: boolean): string | null {
  const parts: string[] = [];
  if (r.edge.kind === "trial" && r.edge.duration) parts.push(`Trial, ${r.edge.duration}`);
  if (r.edge.kind === "conditional") {
    if (nested && conditionsOf(r.edge).some((c) => OWN_PAYMENT.has(c))) parts.push(`Not through this plan`);
    else parts.push(r.state === "blocked" && r.reason ? r.reason : (conditionNote(r) ?? "Conditions apply"));
  }
  if (r.edge.tier) parts.push(r.edge.tier);
  return parts.length ? parts.join(" · ") : null;
}

function itemsFrom(ix: Indexed, result: ReachResult, id: string, depth: number, seen: Set<string>): Item[] {
  const out: Branch[] = [];
  for (const i of ix.outgoing.get(id) ?? []) {
    const r = result.edges[i]!;
    if (r.state === "off") continue;
    const nested = depth > 0;
    // A pay-yourself condition met on the membership's own card does not
    // hold for the copy of it that arrives free through another plan.
    const ownPaymentOnly = nested && conditionsOf(r.edge).some((c) => OWN_PAYMENT.has(c));
    const applies = (r.state === "active" || r.state === "option" || r.state === "trial") && !ownPaymentOnly;
    const to = r.edge.to;
    const children =
      ix.plans.has(to) && applies && depth + 1 < MAX_DEPTH && !seen.has(to)
        ? itemsFrom(ix, result, to, depth + 1, new Set(seen).add(to))
        : [];
    out.push({ kind: "branch", edge: r, id: to, applies, note: noteFor(r, nested), children });
  }
  out.sort(
    (a, b) =>
      Number(b.applies) - Number(a.applies) ||
      RANK[a.edge.state] - RANK[b.edge.state] ||
      nameOf(ix, a.id).localeCompare(nameOf(ix, b.id)),
  );
  // Fold each "pick one" group into one item, where its first option sorts.
  const items: Item[] = [];
  const groups = new Map<string, Choice>();
  for (const b of out) {
    const group = b.edge.edge.kind === "pickOne" ? b.edge.edge.group : undefined;
    if (!group) {
      items.push(b);
      continue;
    }
    let choice = groups.get(group);
    if (!choice) {
      choice = { kind: "choice", key: `${id}:${group}`, label: choiceLabel(ix, b.edge), applies: false, options: [] };
      groups.set(group, choice);
      items.push(choice);
    }
    choice.options.push(b);
    choice.applies ||= b.applies;
  }
  return items;
}

/** One card per plan you pay for, most recently added first. */
export function sourceCards(ix: Indexed, result: ReachResult, paid: readonly string[]): SourceCard[] {
  return [...paid]
    .reverse()
    .filter((id) => ix.plans.has(id))
    .map((id) => ({ id, items: itemsFrom(ix, result, id, 0, new Set([id])) }));
}

/** Every route that brings an item you get more than once. */
export function routesTo(result: ReachResult, id: string): Route[] {
  const node = result.nodes.get(id);
  if (!node) return [];
  const routes: Route[] = node.via
    .filter((r) => r.state === "active" || r.state === "option")
    .map((r) => {
      const from = r.edge.from;
      const fromNode = result.nodes.get(from);
      const bringer = fromNode?.paid ? undefined : fromNode?.via.find((v) => v.state === "active" || v.state === "option");
      return { from, through: bringer ? bringer.edge.from : null, edge: r };
    });
  if (node.paid) routes.push({ from: null, through: null, edge: null });
  return routes;
}

/** Things you pay for yourself that are not plans: perks bought directly. */
export function paidPerks(ix: Indexed, paid: readonly string[]): string[] {
  return paid.filter((id) => ix.perks.has(id));
}

/**
 * Subscriptions you can pay for on their own, so the picker can offer each
 * as one tap: memberships other plans include (Uber One, Apple One) and
 * perks with a price of their own (Netflix, Disney+). The ones the most
 * plans include come first, since those are the likeliest to be paid twice.
 */
export function subscriptions(ix: Indexed): string[] {
  const ids = [
    ...ix.catalogue.plans.filter((p) => (ix.incoming.get(p.id)?.length ?? 0) > 0).map((p) => p.id),
    ...ix.catalogue.perks.filter((p) => p.directPriceMonthly != null).map((p) => p.id),
  ];
  const reach = (id: string) => ix.incoming.get(id)?.length ?? 0;
  return ids.sort((a, b) => reach(b) - reach(a) || nameOf(ix, a).localeCompare(nameOf(ix, b)));
}
