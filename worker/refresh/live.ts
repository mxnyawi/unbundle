/**
 * The live catalogue: the bundled data/catalogue.json with what the refresh
 * job has learned laid over it. Pure functions, so every rule is unit-tested.
 */
import { Catalogue, ownSiteCheck, type Catalogue as CatalogueT } from "../../data/schema";
import { claimKey, conditionId, edgeId } from "./claims";
import type { ClaimState, RefreshState } from "./state";

/** A claim missing from its readable page for this long is taken down. */
export const RETIRE_DAYS = 14;

const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;
/**
 * Take a claim down only when a page we could read lacked its quote on the
 * first day and again 14 or more days later. One bad read followed by a
 * fortnight of refusals proves nothing, so it never retires a claim.
 */
export function shouldRetire(s: ClaimState): boolean {
  return (
    s.missingSince !== null &&
    !!s.missingSeenAt &&
    days(s.missingSince, s.missingSeenAt) >= RETIRE_DAYS &&
    // Taking a claim down needs proof of a change: the job read the quote
    // once and then lost it. A quote it has never managed to read (a PDF
    // table laid out differently, say) is the reader's fault, not the
    // page's, and goes to a person through /api/health instead.
    !!s.confirmedAt &&
    s.confirmedAt <= s.missingSince
  );
}

const later = (a: string, b: string | null | undefined) => (b && b > a ? b : a);

/**
 * Bundled data plus overlay corrections and added edges, before retirement.
 * The refresh job checks claims against this, so a retired claim keeps being
 * checked and comes back if its wording returns.
 */
export function applyOverlay(bundled: CatalogueT, state: RefreshState): CatalogueT {
  const c = structuredClone(bundled);
  // Plans and perks the job found come first, so corrections and edges can refer to them.
  const ids = new Set([...c.plans.map((p) => p.id), ...c.perks.map((p) => p.id)]);
  const providers = new Set(c.providers.map((p) => p.id));
  for (const plan of state.addedPlans ?? []) {
    if (ids.has(plan.id) || !providers.has(plan.providerId)) continue;
    ids.add(plan.id);
    c.plans.push(structuredClone(plan));
  }
  // A found perk lives only as long as an edge the job added points to it.
  const wanted = new Set(state.added.map((e) => e.to));
  for (const perk of state.addedPerks ?? []) {
    if (ids.has(perk.id) || !wanted.has(perk.id)) continue;
    ids.add(perk.id);
    c.perks.push(structuredClone(perk));
  }
  // A page that moved within its own site is read at its new address.
  const moved = state.moved ?? {};
  const at = (url: string) => {
    let to = url;
    for (let hop = 0; hop < 4 && moved[to] && moved[to] !== to; hop++) to = moved[to]!;
    return to;
  };
  for (const p of c.plans) p.sourceUrl = at(p.sourceUrl);
  for (const p of c.perks) if (p.sourceUrl) p.sourceUrl = at(p.sourceUrl);
  for (const e of c.edges) e.sourceUrl = at(e.sourceUrl);
  const entry = (key: string, base: string | null | undefined) => {
    const e = state.overlay[key];
    return e && e.base === (base ?? null) ? e : null;
  };
  for (const p of c.plans) {
    const e = entry(claimKey("plan", p.id), p.quote);
    if (!e) continue;
    p.quote = e.quote;
    if (e.pence !== undefined) p.priceMonthly = e.pence;
    if (e.penceAnnual !== undefined) p.priceAnnual = e.penceAnnual;
  }
  for (const p of c.perks) {
    const e = entry(claimKey("perk", p.id), p.quote);
    if (!e) continue;
    p.quote = e.quote;
    if (e.pence !== undefined) p.directPriceMonthly = e.pence;
  }
  for (const edge of c.edges) {
    const e = entry(claimKey("edge", edgeId(edge.from, edge.to)), edge.quote);
    if (e) edge.quote = e.quote;
    // A reworded condition is kept up to date, but never takes the edge down:
    // only the quote that states the perk decides whether the edge stays.
    if (edge.conditionQuote) {
      const c = entry(claimKey("edge", conditionId(edge.from, edge.to)), edge.conditionQuote);
      if (c) edge.conditionQuote = c.quote;
    }
  }
  const nodes = new Set([...c.plans.map((p) => p.id), ...c.perks.map((p) => p.id)]);
  const plans = new Set(c.plans.map((p) => p.id));
  const existing = new Set(c.edges.map((e) => edgeId(e.from, e.to)));
  const onOwnSite = ownSiteCheck(c);
  for (const add of state.added) {
    const id = edgeId(add.from, add.to);
    // A person may have added the same edge in git since: theirs wins. An edge
    // read on a third party's page is not proof, and would fail validation.
    if (existing.has(id) || !plans.has(add.from) || !nodes.has(add.to) || !onOwnSite(add)) continue;
    existing.add(id);
    c.edges.push({ ...structuredClone(add), sourceUrl: at(add.sourceUrl) });
  }
  return c;
}

/**
 * Stamp confirmed dates, take down long-missing claims, and validate. Returns
 * null if the result is not a valid catalogue, so a bad run never goes live.
 */
export function finalise(effective: CatalogueT, state: RefreshState, _today: string): CatalogueT | null {
  const c = structuredClone(effective);
  let newest = c.updatedAt;

  const status = (key: string, quote: string | null | undefined) => {
    const s = state.claims[key];
    if (!s || s.quote !== (quote ?? null)) return { confirmedAt: null, retire: false };
    const retire = shouldRetire(s);
    return { confirmedAt: retire ? null : s.confirmedAt, retire };
  };

  for (const p of c.plans) {
    const s = status(claimKey("plan", p.id), p.quote);
    if (s.retire) {
      p.priceMonthly = null;
      p.priceAnnual = null;
      delete p.quote;
    }
    p.checkedAt = later(p.checkedAt, s.confirmedAt);
    newest = later(newest, s.confirmedAt);
  }
  for (const p of c.perks) {
    if (!p.sourceUrl) continue;
    const s = status(claimKey("perk", p.id), p.quote);
    if (s.retire) {
      p.directPriceMonthly = null;
      p.directPlanName = null;
      delete p.quote;
    }
    if (s.confirmedAt) p.checkedAt = later(p.checkedAt ?? s.confirmedAt, s.confirmedAt);
    newest = later(newest, s.confirmedAt);
  }
  c.edges = c.edges.filter((e) => {
    const s = status(claimKey("edge", edgeId(e.from, e.to)), e.quote);
    e.checkedAt = later(e.checkedAt, s.confirmedAt);
    newest = later(newest, s.confirmedAt);
    return !s.retire;
  });
  c.updatedAt = newest;

  const parsed = Catalogue.safeParse(c);
  return parsed.success ? parsed.data : null;
}

/** Keys of claims that `finalise` would take down today. */
export function retiredKeys(effective: CatalogueT, state: RefreshState, _today: string): string[] {
  const out: string[] = [];
  const check = (key: string, quote: string | null | undefined) => {
    const s = state.claims[key];
    if (s && s.quote === (quote ?? null) && shouldRetire(s)) out.push(key);
  };
  for (const p of effective.plans) check(claimKey("plan", p.id), p.quote);
  for (const p of effective.perks) if (p.sourceUrl) check(claimKey("perk", p.id), p.quote);
  for (const e of effective.edges) check(claimKey("edge", edgeId(e.from, e.to)), e.quote);
  return out;
}
