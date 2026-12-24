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
  /** The same over a year: the yearly price where that is what they pay, else twelve months. */
  savingYearly: number;
}

export interface ReachResult {
  edges: EdgeResult[];
  nodes: Map<string, NodeResult>;
  /** Overlapping nodes, largest saving first. */
  overlaps: NodeResult[];
  /** Total monthly saving in pence. */
  saving: number;
  /** Total yearly saving in pence, from the yearly price of anything billed yearly. */
  savingYearly: number;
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

/** What stopping `id` saves over a year, in pence: its yearly price if that is how it is billed. */
function yearlyOf(ix: Indexed, id: string, annual: ReadonlySet<string>, monthly: number): number {
  const plan = ix.plans.get(id);
  if (plan?.priceAnnual != null && (annual.has(id) || plan.priceMonthly == null)) return plan.priceAnnual;
  return monthly * 12;
}

/** An edge is live on `today` unless it has expired. */
export function isLive(edge: Edge, today: string): boolean {
  return !edge.expiresAt || edge.expiresAt >= today;
}

interface Context {
  paid: ReadonlySet<string>;
  annual: ReadonlySet<string>;
  newTo: ReadonlySet<string>;
  age18to24: boolean;
  live: readonly boolean[];
}

interface Propagated {
  states: EdgeState[];
  reasons: (string | undefined)[];
  /** Plans whose edges fire: paid for, or reached by an edge that passes membership on. */
  on: Set<string>;
}

/**
 * Which edges fire, for one way of filling the "pick one" groups.
 *
 * A plan is "firm" when you pay for it or a firm plan plainly includes it. A
 * plan reached only as an unchosen option (EE lets you pick Apple One) is on,
 * so the graph can show what it would bring, but everything it brings is
 * itself only an option: you get it only if you spend the pick on that plan.
 * Iterates to a fixpoint, so chains of any length work and cycles terminate.
 */
function propagate(ix: Indexed, ctx: Context, picks: Selection["picks"]): Propagated {
  const edges = ix.catalogue.edges;
  const firm = new Set<string>([...ctx.paid].filter((id) => ix.plans.has(id)));
  const on = new Set<string>(firm);
  const states: EdgeState[] = edges.map(() => "off");
  const reasons: (string | undefined)[] = edges.map(() => undefined);

  let changed = true;
  while (changed) {
    changed = false;
    edges.forEach((edge, i) => {
      if (!ctx.live[i] || !on.has(edge.from)) return;
      let [state, reason] = edgeState(ix, edge, ctx.paid, ctx.annual, ctx.newTo, ctx.age18to24, picks);
      if (state === "active" && !firm.has(edge.from)) {
        state = "option";
        reason = `Only if you pick ${nameOf(ix, edge.from)}`;
      }
      if (states[i] !== state) {
        states[i] = state;
        reasons[i] = reason;
        changed = true;
      }
      if (!ix.plans.has(edge.to)) return;
      if (state === "active" && !firm.has(edge.to)) {
        firm.add(edge.to);
        on.add(edge.to);
        changed = true;
      } else if (state === "option" && !on.has(edge.to)) {
        on.add(edge.to);
        changed = true;
      }
    });
  }
  return { states, reasons, on };
}

export function reach(ix: Indexed, selection: Selection, today: string): ReachResult {
  const paid = new Set(selection.paid.filter((id) => ix.plans.has(id) || ix.perks.has(id)));
  const annual = new Set(selection.annual.filter((id) => paid.has(id)));
  // You cannot be new to something you already pay for.
  const newTo = new Set((selection.newTo ?? []).filter((id) => !paid.has(id)));
  const edges = ix.catalogue.edges;
  const ctx: Context = {
    paid,
    annual,
    newTo,
    age18to24: selection.age18to24 === true,
    live: edges.map((e) => isLive(e, today)),
  };
  const { states, reasons, on } = propagate(ix, ctx, selection.picks);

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
      savingYearly: 0,
    });
  }

  // Saving: what you pay directly for something you already get free.
  // Items covered by a plain inclusion are saved in full. Items covered only
  // through open "pick one" groups depend on how the picks are spent, so try
  // the ways of spending them and keep the one that saves the most.
  const pickOnly: NodeResult[] = [];
  for (const node of nodes.values()) {
    if (!node.overlap || !node.paid || node.monthlyPrice == null) continue;
    if (node.via.some((r) => r.state === "active")) node.saving = node.monthlyPrice;
    else pickOnly.push(node);
  }
  if (pickOnly.length > 0) {
    let best = new Set<string>();
    let bestValue = 0;
    for (const variant of pickVariants(ix, edgeResults, new Set(pickOnly.map((n) => n.id)))) {
      const tried = propagate(ix, ctx, { ...selection.picks, ...variant });
      const covered = pickOnly.filter((n) => (ix.incoming.get(n.id) ?? []).some((i) => tried.states[i] === "active"));
      const value = covered.reduce((sum, n) => sum + (n.monthlyPrice ?? 0), 0);
      if (value > bestValue) {
        bestValue = value;
        best = new Set(covered.map((n) => n.id));
      }
    }
    for (const node of pickOnly) node.saving = best.has(node.id) ? node.monthlyPrice ?? 0 : 0;
  }

  for (const node of nodes.values()) {
    if (node.saving > 0) node.savingYearly = yearlyOf(ix, node.id, annual, node.saving);
  }

  const overlaps = [...nodes.values()]
    .filter((n) => n.overlap)
    .sort((a, b) => b.saving - a.saving || b.count - a.count || a.name.localeCompare(b.name));
  const saving = overlaps.reduce((sum, n) => sum + n.saving, 0);
  const savingYearly = overlaps.reduce((sum, n) => sum + n.savingYearly, 0);

  // What you really hold at once: every plain inclusion, plus as many options
  // of each open "pick one" group as it lets you pick. An option counts for
  // its own price only, and nothing is counted twice, so the value is a floor.
  const counted = new Set<string>();
  let includedValue = 0;
  for (const node of nodes.values()) {
    if (!node.via.some((r) => r.state === "active")) continue;
    counted.add(node.id);
    includedValue += monthlyPriceOf(ix, node.id, annual) ?? 0;
  }
  const groups = new Map<string, { picks: number; options: string[] }>();
  for (const r of edgeResults) {
    if (r.state !== "option" || r.edge.kind !== "pickOne") continue;
    // A group inside a plan that is itself only an option needs that pick first.
    const parent = nodes.get(r.edge.from)!;
    if (!parent.paid && !parent.via.some((v) => v.state === "active")) continue;
    const g = groups.get(pickKey(r.edge)) ?? { picks: r.edge.picks ?? 1, options: [] };
    g.options.push(r.edge.to);
    groups.set(pickKey(r.edge), g);
  }
  for (const g of groups.values()) {
    const free = g.options
      .filter((id) => !counted.has(id))
      .sort((a, b) => (monthlyPriceOf(ix, b, annual) ?? 0) - (monthlyPriceOf(ix, a, annual) ?? 0) || a.localeCompare(b));
    for (const id of free.slice(0, g.picks)) {
      counted.add(id);
      includedValue += monthlyPriceOf(ix, id, annual) ?? 0;
    }
  }
  const includedCount = counted.size;

  return { edges: edgeResults, nodes, overlaps, saving, savingYearly, includedCount, includedValue };
}

/** At most this many ways of spending the open picks are tried; each is valid, so the saving stays a floor. */
const MAX_VARIANTS = 256;

/**
 * Ways to fill the open "pick one" groups that could cover something in
 * `targets`: only options that are a target, or lead to one, are worth a pick.
 */
function pickVariants(ix: Indexed, edges: readonly EdgeResult[], targets: ReadonlySet<string>): Record<string, string[]>[] {
  const leads = new Map<string, boolean>();
  const leadsTo = (id: string, seen: Set<string>): boolean => {
    if (targets.has(id)) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    const known = leads.get(id);
    if (known !== undefined) return known;
    const found = (ix.outgoing.get(id) ?? []).some((i) => edges[i]!.state !== "off" && leadsTo(edges[i]!.edge.to, seen));
    leads.set(id, found);
    return found;
  };
  const groups = new Map<string, { picks: number; options: string[] }>();
  for (const r of edges) {
    if (r.state !== "option" || r.edge.kind !== "pickOne") continue;
    const g = groups.get(pickKey(r.edge)) ?? { picks: r.edge.picks ?? 1, options: [] };
    if (leadsTo(r.edge.to, new Set())) g.options.push(r.edge.to);
    groups.set(pickKey(r.edge), g);
  }
  let variants: Record<string, string[]>[] = [{}];
  for (const [key, g] of groups) {
    if (g.options.length === 0) continue;
    const choices = subsetsOf(g.options, g.picks);
    variants = variants.flatMap((v) => choices.map((c) => ({ ...v, [key]: c }))).slice(0, MAX_VARIANTS);
  }
  return variants;
}

/** Subsets of `items` with exactly `n` members, or all of them when there are fewer. */
function subsetsOf<T>(items: readonly T[], n: number): T[][] {
  if (items.length <= n) return [[...items]];
  const out: T[][] = [];
  const walk = (start: number, current: T[]) => {
    if (current.length === n) {
      out.push(current);
      return;
    }
    for (let i = start; i < items.length; i++) walk(i + 1, [...current, items[i]!]);
  };
  walk(0, []);
  return out;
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
