/**
 * best: a wish list -> the cheapest ways to get everything on it.
 *
 * Pure and synchronous. Reachability always comes from reach(); this module
 * only decides what to pay for. Each thing you could pay for becomes one or
 * more "offers" (monthly or yearly billing, and each way of choosing its
 * "pick one" extras). The search then finds the cheapest sets of offers that
 * cover the whole wish list, exactly, not by a greedy guess.
 */
import type { ProviderKind } from "../../data/schema";
import { conditionsOf, isLive, monthlyPriceOf, pickKey, reach, type Indexed, type ReachResult } from "./reach";
import type { Edge } from "../../data/schema";

export interface WishOptions {
  today: string;
  /** What the person already pays for: free to keep, so it costs nothing here. */
  owned?: readonly string[];
  /** Of `owned`, what is billed yearly. */
  ownedAnnual?: readonly string[];
  age18to24?: boolean;
  /** What the person has no plan for now, so new-customer offers on it count. */
  newTo?: readonly string[];
  /**
   * Kinds of plan not to suggest buying, e.g. ["mobile"] for someone happy
   * with their phone contract. What they already pay for is always used.
   */
  exclude?: readonly ProviderKind[];
  /** How many different answers to return. */
  limit?: number;
}

export interface Purchase {
  id: string;
  /** Billed yearly; `monthly` is then the yearly price over twelve. */
  yearly: boolean;
  /** Choices in its "pick one" groups, keyed by pickKey(). */
  picks: Record<string, string[]>;
  /** Pence a month this adds. Zero for something already paid for. */
  monthly: number;
  owned: boolean;
  /** Wish-list items this purchase provides. */
  covers: string[];
}

export interface Source {
  id: string;
  /** The plan it comes through, or null when you pay for it directly. */
  from: string | null;
  /** The tier you get, when it differs from the name, e.g. "Standard with adverts". */
  tier?: string;
}

export interface Combo {
  /** Pence a month for the new purchases; owned ones add nothing. */
  monthly: number;
  purchases: Purchase[];
  /** Where each wish-list item comes from, in wish-list order. */
  sources: Source[];
  /** Everything else you would get for free, most valuable first. */
  extras: string[];
  result: ReachResult;
}

export interface WishResult {
  combos: Combo[];
  /** Wish-list items nothing priced can provide (trials never count; new-customer offers only with newTo). */
  unreachable: string[];
  /** Plans that would provide something on the list but publish no price. */
  unpriced: { id: string; covers: string[] }[];
}

/** At most this many wish-list items: the search is exact, so keep it bounded. */
export const MAX_WISHES = 12;
/** At most this many ways of choosing extras are tried for one plan. */
const MAX_PICK_VARIANTS = 64;
/** Search steps before settling for the best found so far. Real lists finish far below it. */
const MAX_STEPS = 200_000;

export function bestCombos(ix: Indexed, wishes: readonly string[], opts: WishOptions): WishResult {
  const wanted = [...new Set(wishes)].filter((id) => ix.plans.has(id) || ix.perks.has(id)).slice(0, MAX_WISHES);
  const empty: WishResult = { combos: [], unreachable: [], unpriced: [] };
  if (wanted.length === 0) return empty;

  const owned = new Set(opts.owned ?? []);
  const ownedAnnual = new Set(opts.ownedAnnual ?? []);
  const age = opts.age18to24 === true;
  const newTo = opts.newTo ?? [];
  const limit = opts.limit ?? 3;
  const bit = new Map(wanted.map((id, i) => [id, 1 << i]));
  const full = (1 << wanted.length) - 1;
  const maskOf = (ids: Iterable<string>) => [...ids].reduce((m, id) => m | (bit.get(id) ?? 0), 0);

  /** Wish-list items a reach result provides for real: paid for, or a plain inclusion. */
  const provided = (r: ReachResult, paid: string): string[] =>
    wanted.filter((id) => id === paid || r.nodes.get(id)!.via.some((v) => v.state === "active"));

  const offers: (Purchase & { mask: number })[] = [];
  const unpriced: WishResult["unpriced"] = [];
  const ids = [...new Set([...ix.plans.keys(), ...ix.perks.keys()])];
  const excluded = new Set(opts.exclude ?? []);

  for (const id of ids) {
    const isOwned = owned.has(id);
    const kind = kindOf(ix, id);
    if (!isOwned && kind && excluded.has(kind)) continue;
    const open = reach(ix, { paid: [id], annual: isOwned && ownedAnnual.has(id) ? [id] : [], age18to24: age, newTo }, opts.today);
    // With every "pick one" group open, does this reach anything on the list at all?
    const reachable = wanted.filter(
      (w) => w === id || open.nodes.get(w)!.via.some((v) => v.state === "active" || v.state === "option"),
    );
    if (reachable.length === 0) continue;

    const billing = billingsOf(ix, id, isOwned, ownedAnnual.has(id));
    if (billing.length === 0) {
      // A perk with no price of its own is not something to buy; a plan is.
      if (ix.plans.has(id)) unpriced.push({ id, covers: reachable });
      continue;
    }

    for (const picks of pickVariants(ix, open, wanted, opts.today, age, newTo)) {
      for (const { yearly, monthly } of billing) {
        const r = reach(ix, { paid: [id], annual: yearly ? [id] : [], age18to24: age, newTo, picks }, opts.today);
        const covers = provided(r, id);
        if (covers.length === 0) continue;
        offers.push({ id, yearly, picks, monthly, owned: isOwned, covers, mask: maskOf(covers) });
      }
    }
  }

  const coverable = offers.reduce((m, o) => m | o.mask, 0);
  const unreachable = wanted.filter((id) => (coverable & bit.get(id)!) === 0);
  if (unreachable.length > 0) return { combos: [], unreachable, unpriced };

  const kept = cheapestPerCover(offers);

  // Branch on the first item not yet covered; every answer is reached once per
  // order of choices, so answers are keyed by what they buy.
  type Found = { monthly: number; offers: typeof kept };
  const found = new Map<string, Found>();
  const ranked = (): Found[] => [...found.values()].sort((a, b) => a.monthly - b.monthly);
  const bound = (): number => {
    const r = ranked();
    return r.length < limit ? Infinity : r[limit - 1]!.monthly;
  };

  let steps = 0;
  const search = (mask: number, chosen: typeof kept, cost: number) => {
    if (++steps > MAX_STEPS || cost > bound()) return;
    if (mask === full) {
      // Skip answers with a purchase that adds nothing: a cheaper subset exists.
      const redundant = chosen.some((o) => chosen.filter((x) => x !== o).reduce((m, x) => m | x.mask, 0) === full);
      if (redundant) return;
      const key = chosen.map((o) => o.id).sort().join("+");
      const prev = found.get(key);
      if (!prev || cost < prev.monthly) found.set(key, { monthly: cost, offers: [...chosen] });
      return;
    }
    const next = wanted.findIndex((_, i) => (mask & (1 << i)) === 0);
    for (const o of kept) {
      if ((o.mask & (1 << next)) === 0 || chosen.some((c) => c.id === o.id)) continue;
      chosen.push(o);
      search(mask | o.mask, chosen, cost + o.monthly);
      chosen.pop();
    }
  };
  search(0, [], 0);

  const combos = ranked()
    .slice(0, limit)
    .map((f) => describe(ix, wanted, f.offers, f.monthly, opts.today, age, newTo));
  return { combos, unreachable: [], unpriced };
}

/**
 * New-customer offers on the wish list: what the person could say is new to
 * them, and the offers that would then count. Nothing already paid for.
 */
export function newCustomerOffers(
  ix: Indexed,
  wishes: readonly string[],
  owned: readonly string[],
  today: string,
): { id: string; offers: Edge[] }[] {
  return [...new Set(wishes)]
    .filter((id) => !owned.includes(id))
    .map((id) => ({
      id,
      offers: (ix.incoming.get(id) ?? [])
        .map((i) => ix.catalogue.edges[i]!)
        .filter((e) => isLive(e, today) && conditionsOf(e).includes("newCustomer")),
    }))
    .filter((o) => o.offers.length > 0);
}

/** The kind of provider behind a plan; undefined for a perk bought on its own. */
export function kindOf(ix: Indexed, id: string): ProviderKind | undefined {
  const plan = ix.plans.get(id);
  if (!plan) return undefined;
  return ix.catalogue.providers.find((p) => p.id === plan.providerId)?.kind;
}

function billingsOf(ix: Indexed, id: string, owned: boolean, ownedAnnual: boolean): { yearly: boolean; monthly: number }[] {
  if (owned) return [{ yearly: ownedAnnual, monthly: 0 }];
  const plan = ix.plans.get(id);
  if (plan) {
    const out: { yearly: boolean; monthly: number }[] = [];
    if (plan.priceMonthly != null) out.push({ yearly: false, monthly: plan.priceMonthly });
    if (plan.priceAnnual != null) out.push({ yearly: true, monthly: Math.round(plan.priceAnnual / 12) });
    return out;
  }
  const price = monthlyPriceOf(ix, id, new Set());
  return price == null ? [] : [{ yearly: false, monthly: price }];
}

/**
 * Every useful way to fill the "pick one" groups this purchase opens. Options
 * that lead to nothing on the list are never worth a pick, so a group may be
 * left empty; the rest are tried in every combination up to the group's size.
 */
function pickVariants(
  ix: Indexed,
  open: ReachResult,
  wanted: readonly string[],
  today: string,
  age: boolean,
  newTo: readonly string[],
): Record<string, string[]>[] {
  const groups = new Map<string, { picks: number; options: string[] }>();
  for (const r of open.edges) {
    if (r.state !== "option") continue;
    const key = pickKey(r.edge);
    const g = groups.get(key) ?? { picks: r.edge.picks ?? 1, options: [] };
    g.options.push(r.edge.to);
    groups.set(key, g);
  }
  const useful = (option: string) => {
    if (wanted.includes(option)) return true;
    const r = reach(ix, { paid: [option], annual: [], age18to24: age, newTo }, today);
    return wanted.some((w) => r.nodes.get(w)!.via.some((v) => v.state === "active" || v.state === "option"));
  };

  let variants: Record<string, string[]>[] = [{}];
  for (const [key, g] of groups) {
    const options = [...new Set(g.options)].filter(useful);
    const choices = subsetsUpTo(options, g.picks);
    variants = variants.flatMap((v) => choices.map((c) => ({ ...v, [key]: c }))).slice(0, MAX_PICK_VARIANTS);
  }
  return variants;
}

/** All subsets of `items` with at most `n` members, the empty one included. */
function subsetsUpTo<T>(items: readonly T[], n: number): T[][] {
  const out: T[][] = [[]];
  const walk = (start: number, current: T[]) => {
    for (let i = start; i < items.length; i++) {
      const next = [...current, items[i]!];
      out.push(next);
      if (next.length < n) walk(i + 1, next);
    }
  };
  if (n > 0) walk(0, []);
  return out;
}

/**
 * One offer per purchase and set of wishes covered: the cheapest. Offers that
 * a cheaper one beats are kept on purpose, since they are the alternatives.
 */
function cheapestPerCover<T extends { mask: number; monthly: number; id: string }>(offers: T[]): T[] {
  const best = new Map<string, T>();
  for (const o of offers) {
    const key = `${o.id}|${o.mask}`;
    const prev = best.get(key);
    if (!prev || o.monthly < prev.monthly) best.set(key, o);
  }
  return [...best.values()].sort((a, b) => a.monthly - b.monthly || popcount(b.mask) - popcount(a.mask));
}

function popcount(n: number): number {
  let c = 0;
  for (; n; n &= n - 1) c++;
  return c;
}

function describe(
  ix: Indexed,
  wanted: readonly string[],
  offers: (Purchase & { mask: number })[],
  monthly: number,
  today: string,
  age: boolean,
  newTo: readonly string[],
): Combo {
  const purchases = offers
    .map(({ mask: _mask, ...p }) => p)
    .sort((a, b) => Number(a.owned) - Number(b.owned) || b.monthly - a.monthly || a.id.localeCompare(b.id));
  const paid = purchases.map((p) => p.id);
  const picks = Object.assign({}, ...purchases.map((p) => p.picks)) as Record<string, string[]>;
  const result = reach(
    ix,
    { paid, annual: purchases.filter((p) => p.yearly).map((p) => p.id), age18to24: age, newTo, picks },
    today,
  );

  const sources: Source[] = wanted.map((id) => {
    if (paid.includes(id)) return { id, from: null };
    const via = result.nodes.get(id)!.via.find((v) => v.state === "active")!;
    return { id, from: via.edge.from, ...(via.edge.tier ? { tier: via.edge.tier } : {}) };
  });

  const price = (id: string) => monthlyPriceOf(ix, id, new Set()) ?? 0;
  const extras = [...result.nodes.values()]
    .filter((n) => !wanted.includes(n.id) && !n.paid && n.via.some((v) => v.state === "active"))
    .map((n) => n.id)
    .sort((a, b) => price(b) - price(a) || a.localeCompare(b));

  return { monthly, purchases, sources, extras, result };
}
