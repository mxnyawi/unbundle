/**
 * reach: selections -> what lights up, how many times, and the saving.
 *
 * Pure and synchronous. The UI never computes reachability itself; it renders
 * whatever this returns. Every rule in the PRD's "Rules the graph follows"
 * lives here and is covered by tests/unit/reach.test.ts.
 */
import type { Catalogue, Condition, Edge, Plan, Perk } from "../../data/schema";

export interface Selection {
  /** Ids (plans, memberships or perks) the person pays for themselves. */
  paid: readonly string[];
  /** Subset of `paid` that is billed yearly. */
  annual: readonly string[];
  /** The person is aged 18 to 24. */
  age18to24?: boolean;
  /**
   * Things the person has no plan for now and could join as a new customer.
   * A new-customer offer counts only for these; anything else is shown, not counted.
   */
  newTo?: readonly string[];
  /**
   * The options chosen in "pick one" groups, keyed by `pickKey(edge)`. A group
   * listed here offers only its chosen options; the rest are blocked. A group
   * not listed stays open: every option is shown as one you could pick.
   */
  picks?: Readonly<Record<string, readonly string[]>>;
}

/** The key of a "pick one" group: the plan that offers it and the group id. */
export function pickKey(edge: Pick<Edge, "from" | "group">): string {
  return `${edge.from}#${edge.group ?? ""}`;
}

/** An edge's conditions as a list, empty when it has none. */
export function conditionsOf(edge: Pick<Edge, "condition">): Condition[] {
  if (!edge.condition) return [];
  return Array.isArray(edge.condition) ? edge.condition : [edge.condition];
}

export const EMPTY_SELECTION: Selection = { paid: [], annual: [] };

/**
 * off      the parent plan is not active
 * active   on, and counts towards overlaps and saving
 * option   one of a "pick one" group: lit, counts, but only one per group applies
 * trial    time-limited, or new customers only and not marked new: shown, never counted
 * blocked  the parent is active but the condition is not met (e.g. annual plan only)
 */
export type EdgeState = "off" | "active" | "option" | "trial" | "blocked";

export interface EdgeResult {
  index: number;
  edge: Edge;
  state: EdgeState;
  /** Why an edge is blocked or not counted, in plain words. */
  reason?: string;
}

export interface NodeResult {
  id: string;
  kind: "plan" | "perk";
  name: string;
  /** Reached by any non-off edge, or paid for. */
  lit: boolean;
  paid: boolean;
  /** Incoming edges that are not off. */
  via: EdgeResult[];
  /** Active + option edges, plus one if paid. */
  count: number;
  overlap: boolean;
  /** Monthly price in pence for what this person pays, or null. */
  monthlyPrice: number | null;
  /** Pence per month this person could stop paying for this item. */
  saving: number;
}

export interface ReachResult {
  edges: EdgeResult[];
  nodes: Map<string, NodeResult>;
  /** Overlapping nodes, largest saving first. */
  overlaps: NodeResult[];
  /** Total monthly saving in pence. */
  saving: number;
  /** Plans and perks reached free through something you pay for. */
  includedCount: number;
  /**
   * What the included items would cost bought directly, pence per month.
   * Each "pick one" group adds only its dearest option; items with no public
   * price add nothing. A floor, not an estimate.
   */
  includedValue: number;
}

export interface Indexed {
  catalogue: Catalogue;
  plans: Map<string, Plan>;
  perks: Map<string, Perk>;
  incoming: Map<string, number[]>;
  outgoing: Map<string, number[]>;
}

export function indexCatalogue(catalogue: Catalogue): Indexed {
  const plans = new Map(catalogue.plans.map((p) => [p.id, p]));
  const perks = new Map(catalogue.perks.map((p) => [p.id, p]));
  const incoming = new Map<string, number[]>();
  const outgoing = new Map<string, number[]>();
  catalogue.edges.forEach((e, i) => {
    push(incoming, e.to, i);
    push(outgoing, e.from, i);
  });
  return { catalogue, plans, perks, incoming, outgoing };
}

function push(map: Map<string, number[]>, key: string, value: number) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

export function nameOf(ix: Indexed, id: string): string {
  return ix.plans.get(id)?.name ?? ix.perks.get(id)?.name ?? id;
}

/** What this person pays per month for `id`, in pence, or null if unknown. */
export function monthlyPriceOf(ix: Indexed, id: string, annual: ReadonlySet<string>): number | null {
  const plan = ix.plans.get(id);
  if (plan) {
    if (annual.has(id) && plan.priceAnnual != null) return Math.round(plan.priceAnnual / 12);
    if (plan.priceMonthly != null) return plan.priceMonthly;
    if (plan.priceAnnual != null) return Math.round(plan.priceAnnual / 12);
    return null;
  }
  const perk = ix.perks.get(id);
  return perk?.directPriceMonthly ?? null;
}

/** An edge is live on `today` unless it has expired. */
export function isLive(edge: Edge, today: string): boolean {
  return !edge.expiresAt || edge.expiresAt >= today;
}

export function reach(ix: Indexed, selection: Selection, today: string): ReachResult {
  const paid = new Set(selection.paid.filter((id) => ix.plans.has(id) || ix.perks.has(id)));
  const annual = new Set(selection.annual.filter((id) => paid.has(id)));
  // You cannot be new to something you already pay for.
  const newTo = new Set((selection.newTo ?? []).filter((id) => !paid.has(id)));
  const edges = ix.catalogue.edges;
  const live = edges.map((e) => isLive(e, today));

  // A plan is "on" (its edges fire) when paid for, or reached by an edge that
  // passes membership on. Iterate to a fixpoint so chains of any length work
  // (bank -> membership -> streaming) and cycles terminate.
  const on = new Set<string>([...paid].filter((id) => ix.plans.has(id)));
  const states: EdgeState[] = edges.map(() => "off");
  const reasons: (string | undefined)[] = edges.map(() => undefined);

  let changed = true;
  while (changed) {
    changed = false;
    edges.forEach((edge, i) => {
      if (!live[i] || !on.has(edge.from)) return;
      const [state, reason] = edgeState(ix, edge, paid, annual, newTo, selection.age18to24 === true, selection.picks);
      if (states[i] !== state) {
        states[i] = state;
        reasons[i] = reason;
        changed = true;
      }
      if ((state === "active" || state === "option") && ix.plans.has(edge.to) && !on.has(edge.to)) {
        on.add(edge.to);
        changed = true;
      }
    });
  }

  const edgeResults: EdgeResult[] = edges.map((edge, index) => ({
    index,
    edge,
    state: states[index]!,
    ...(reasons[index] ? { reason: reasons[index] } : {}),
  }));

  const nodes = new Map<string, NodeResult>();
  const ids = [...ix.plans.keys(), ...ix.perks.keys()];
  for (const id of ids) {
    const via = (ix.incoming.get(id) ?? [])
      .map((i) => edgeResults[i]!)
      .filter((r) => r.state !== "off");
    const active = via.filter((r) => r.state === "active").length;
    const options = via.filter((r) => r.state === "option").length;
    const isPaid = paid.has(id);
    const count = active + options + (isPaid ? 1 : 0);
    nodes.set(id, {
      id,
      kind: ix.plans.has(id) ? "plan" : "perk",
      name: nameOf(ix, id),
      lit: isPaid || via.length > 0 || on.has(id),
      paid: isPaid,
      via,
      count,
      // Two "pick one" options alone are a choice, not a double payment.
      overlap: count >= 2 && (isPaid || active >= 1),
      monthlyPrice: isPaid ? monthlyPriceOf(ix, id, annual) : null,
      saving: 0,
    });
  }

  // Saving: what you pay directly for something you already get free.
  // Items covered by a plain inclusion are saved in full. Items covered only by
  // "pick one" options compete for each group's picks; assign picks to the
  // most valuable items first (greedy on a transversal matroid is optimal).
  const pickOnly: NodeResult[] = [];
  for (const node of nodes.values()) {
    if (!node.overlap || !node.paid || node.monthlyPrice == null) continue;
    if (node.via.some((r) => r.state === "active")) node.saving = node.monthlyPrice;
    else pickOnly.push(node);
  }
  assignPicks(pickOnly);

  const overlaps = [...nodes.values()]
    .filter((n) => n.overlap)
    .sort((a, b) => b.saving - a.saving || b.count - a.count || a.name.localeCompare(b.name));
  const saving = overlaps.reduce((sum, n) => sum + n.saving, 0);
  const includedCount = [...nodes.values()].filter((n) =>
    n.via.some((r) => r.state === "active" || r.state === "option"),
  ).length;

  let includedValue = 0;
  const bestPick = new Map<string, number>();
  for (const node of nodes.values()) {
    const price = monthlyPriceOf(ix, node.id, annual);
    if (price == null) continue;
    if (node.via.some((r) => r.state === "active")) {
      includedValue += price;
      continue;
    }
    for (const r of node.via) {
      if (r.state !== "option") continue;
      const key = `${r.edge.from}#${r.edge.group}`;
      bestPick.set(key, Math.max(bestPick.get(key) ?? 0, price));
    }
  }
  for (const v of bestPick.values()) includedValue += v;

  return { edges: edgeResults, nodes, overlaps, saving, includedCount, includedValue };
}

function edgeState(
  ix: Indexed,
  edge: Edge,
  paid: ReadonlySet<string>,
  annual: ReadonlySet<string>,
  newTo: ReadonlySet<string>,
  age18to24: boolean,
  picks: Selection["picks"],
): [EdgeState, string | undefined] {
  switch (edge.kind) {
    case "included":
      return ["active", undefined];
    case "pickOne": {
      const chosen = picks?.[pickKey(edge)];
      if (!chosen) return ["option", "You pick one"];
      return chosen.includes(edge.to) ? ["active", undefined] : ["blocked", "You picked something else"];
    }
    case "trial":
      return ["trial", edge.duration ? `Free for ${edge.duration}` : "Free trial"];
    case "conditional": {
      const conditions = conditionsOf(edge);
      if (conditions.length === 0) return ["blocked", "Condition not met"];
      // A hard condition that fails blocks the edge; a new-customer offer the
      // person has not claimed is still worth showing, so it reads as a trial.
      let notNew = false;
      for (const c of conditions) {
        if (c === "newCustomer") {
          if (!newTo.has(edge.to)) notNew = true;
          continue;
        }
        const failed = unmet(ix, c, edge, paid, annual, age18to24);
        if (failed) return ["blocked", failed];
      }
      return notNew ? ["trial", "New customers only"] : ["active", undefined];
    }
  }
}

/** Why a condition other than newCustomer fails, or null when it holds. */
function unmet(
  ix: Indexed,
  condition: Condition,
  edge: Edge,
  paid: ReadonlySet<string>,
  annual: ReadonlySet<string>,
  age18to24: boolean,
): string | null {
  const parent = nameOf(ix, edge.from);
  switch (condition) {
    case "paidDirect":
      return paid.has(edge.from) ? null : `Only if you pay for ${parent} yourself`;
    case "annualBilling":
      return paid.has(edge.from) && annual.has(edge.from) ? null : `${parent} annual plan only`;
    case "age18to24":
      return age18to24 ? null : "Ages 18 to 24 only";
    default:
      return "Condition not met";
  }
}

/** Give each pick-one group's picks to the highest-value items it can cover. */
function assignPicks(candidates: NodeResult[]) {
  if (candidates.length === 0) return;
  const groupKey = (e: Edge) => `${e.from}#${e.group}`;
  const capacity = new Map<string, number>();
  const groupsOf = new Map<string, string[]>();
  for (const node of candidates) {
    const keys = node.via.filter((r) => r.state === "option").map((r) => groupKey(r.edge));
    groupsOf.set(node.id, keys);
    for (const r of node.via) {
      if (r.state === "option") capacity.set(groupKey(r.edge), r.edge.picks ?? 1);
    }
  }
  // Expand each group into `picks` slots, then match items to slots.
  const slotsOf = new Map<string, string[]>();
  for (const [key, n] of capacity) slotsOf.set(key, Array.from({ length: n }, (_, i) => `${key}@${i}`));
  const owner = new Map<string, string>();

  const tryAssign = (id: string, seen: Set<string>): boolean => {
    for (const key of groupsOf.get(id) ?? []) {
      for (const slot of slotsOf.get(key) ?? []) {
        if (seen.has(slot)) continue;
        seen.add(slot);
        const current = owner.get(slot);
        if (current === undefined || tryAssign(current, seen)) {
          owner.set(slot, id);
          return true;
        }
      }
    }
    return false;
  };

  const ordered = [...candidates].sort((a, b) => (b.monthlyPrice ?? 0) - (a.monthlyPrice ?? 0));
  const chosen = new Set<string>();
  // A failed augmenting search leaves existing assignments untouched.
  for (const node of ordered) if (tryAssign(node.id, new Set())) chosen.add(node.id);
  for (const node of candidates) node.saving = chosen.has(node.id) ? node.monthlyPrice ?? 0 : 0;
}

/**
 * Perks that depend on paying for `id` yourself: cancelling `id` would also
 * end these. Used by the perk sheet to warn before suggesting a cancel.
 */
export function dependentsOf(result: ReachResult, ix: Indexed, id: string): EdgeResult[] {
  return (ix.outgoing.get(id) ?? [])
    .map((i) => result.edges[i]!)
    .filter(
      (r) =>
        r.state === "active" &&
        r.edge.kind === "conditional" &&
        conditionsOf(r.edge).some((c) => c === "paidDirect" || c === "annualBilling"),
    );
}
