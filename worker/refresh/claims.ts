/**
 * A claim is one sourced statement in the catalogue: a plan's price, a perk's
 * price, or an edge saying a plan includes a perk. Claims are grouped by the
 * page that proves them, so each page is fetched once.
 */
import type { Catalogue } from "../../data/schema";
import { hasQuote, loose, quoteStatesPrice } from "./text";

export type ClaimKind = "plan" | "perk" | "edge";

export type Claim = {
  key: string;
  kind: ClaimKind;
  url: string;
  quote: string | null;
  /** The price this claim asserts, when it asserts one. */
  pence: number | null;
  /** The yearly price it asserts as well, for plans billed either way. */
  penceAnnual?: number | null;
  /** Plain words for the model and the status page. */
  label: string;
};

export function claimKey(kind: ClaimKind, id: string): string {
  return `${kind}:${id}`;
}

export function edgeId(from: string, to: string): string {
  return `${from}->${to}`;
}

/** The id of the claim for an edge's conditionQuote. */
export function conditionId(from: string, to: string): string {
  return `${edgeId(from, to)}#condition`;
}

export function claimsOf(c: Catalogue): Claim[] {
  const perkName = new Map(c.perks.map((p) => [p.id, p.name]));
  const planName = new Map(c.plans.map((p) => [p.id, p.name]));
  const out: Claim[] = [];
  for (const p of c.plans) {
    out.push({
      key: claimKey("plan", p.id),
      kind: "plan",
      url: p.sourceUrl,
      quote: p.quote ?? null,
      pence: p.priceMonthly,
      penceAnnual: p.priceAnnual,
      label: `${p.name} costs ${p.priceMonthly === null ? "an unknown amount" : `${p.priceMonthly}p`} a month`,
    });
  }
  for (const p of c.perks) {
    if (!p.sourceUrl) continue;
    out.push({
      key: claimKey("perk", p.id),
      kind: "perk",
      url: p.sourceUrl,
      quote: p.quote ?? null,
      pence: p.directPriceMonthly,
      label: `${p.name}${p.directPlanName ? ` (${p.directPlanName})` : ""} costs ${p.directPriceMonthly === null ? "an unknown amount" : `${p.directPriceMonthly}p`} a month on its own`,
    });
  }
  for (const e of c.edges) {
    const from = planName.get(e.from) ?? e.from;
    const to = perkName.get(e.to) ?? planName.get(e.to) ?? e.to;
    const how = e.kind === "pickOne" ? "lets you pick" : e.kind === "trial" ? `gives a free trial (${e.duration}) of` : "includes";
    out.push({
      key: claimKey("edge", edgeId(e.from, e.to)),
      kind: "edge",
      url: e.sourceUrl,
      quote: e.quote,
      pence: null,
      label: `${from} ${how} ${to}${e.tier ? ` (${e.tier})` : ""}`,
    });
    if (e.conditionQuote) {
      out.push({
        key: claimKey("edge", conditionId(e.from, e.to)),
        kind: "edge",
        url: e.sourceUrl,
        quote: e.conditionQuote,
        pence: null,
        label: `Who qualifies when ${from} includes ${to}`,
      });
    }
  }
  return out;
}

export function claimsByUrl(claims: Claim[]): Map<string, Claim[]> {
  const byUrl = new Map<string, Claim[]>();
  for (const claim of claims) {
    const list = byUrl.get(claim.url) ?? [];
    list.push(claim);
    byUrl.set(claim.url, list);
  }
  return byUrl;
}

/** Every price a claim shows must be in its quote: monthly, yearly, or both. */
export function statesPrices(quote: string, pence: number | null, penceAnnual?: number | null): boolean {
  return [pence, penceAnnual].every((p) => p == null || quoteStatesPrice(quote, p));
}

export type Verdict = "confirmed" | "missing" | "unquoted";

/**
 * Is the claim's quote on the page, and does it still state the price we
 * show? A claim with no quote has nothing to check.
 */
export function judge(claim: Claim, looseText: string): Verdict {
  if (!claim.quote) return "unquoted";
  if (!hasQuote(looseText, claim.quote)) return "missing";
  if (!statesPrices(claim.quote, claim.pence, claim.penceAnnual)) return "missing";
  return "confirmed";
}

export { loose };
