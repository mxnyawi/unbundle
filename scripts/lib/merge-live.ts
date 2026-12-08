/**
 * Copy what the live site has learned into the catalogue file's own data,
 * keeping the file's layout: confirmed dates, new wording, changed prices,
 * moved pages, new plans, perks and links, and taken-down claims.
 */
import type { Catalogue } from "../../data/schema";

type Row = Record<string, unknown>;
export type RawCatalogue = { updatedAt: string; plans: Row[]; perks: Row[]; edges: Row[] } & Row;

export type Merged = {
  plansAdded: string[];
  perksAdded: string[];
  edgesAdded: string[];
  edgesRetired: string[];
  pricesChanged: string[];
  pricesRetired: string[];
  pagesMoved: number;
};

/** More claims than this taken down in one go is left for a person to look at. */
export const HOLD_ABOVE = 12;

const key = (e: { from: unknown; to: unknown }) => `${e.from}->${e.to}`;
const setOrDrop = (row: Row, field: string, value: unknown) => {
  if (value === undefined || value === null || value === "") delete row[field];
  else row[field] = value;
};

export function mergeLive(raw: RawCatalogue, live: Catalogue): Merged {
  const out: Merged = { plansAdded: [], perksAdded: [], edgesAdded: [], edgesRetired: [], pricesChanged: [], pricesRetired: [], pagesMoved: 0 };
  const moved = (row: Row, url: string | null) => {
    if (url && row.sourceUrl !== url) {
      row.sourceUrl = url;
      out.pagesMoved++;
    }
  };
  const price = (id: string, was: unknown, now: number | null) => {
    if (was === now) return;
    (now === null ? out.pricesRetired : out.pricesChanged).push(id);
  };

  const plans = new Map(live.plans.map((p) => [p.id, p]));
  for (const p of raw.plans) {
    const l = plans.get(p.id as string);
    if (!l) continue;
    plans.delete(l.id);
    price(l.id, p.priceMonthly, l.priceMonthly);
    p.priceMonthly = l.priceMonthly;
    if (l.priceAnnual !== (p.priceAnnual ?? null)) setOrDrop(p, "priceAnnual", l.priceAnnual);
    moved(p, l.sourceUrl);
    setOrDrop(p, "quote", l.quote);
    p.checkedAt = l.checkedAt;
  }
  for (const l of plans.values()) {
    raw.plans.push({
      id: l.id,
      providerId: l.providerId,
      name: l.name,
      priceMonthly: l.priceMonthly,
      ...(l.priceAnnual != null ? { priceAnnual: l.priceAnnual } : {}),
      sourceUrl: l.sourceUrl,
      ...(l.quote ? { quote: l.quote } : {}),
      checkedAt: l.checkedAt,
    });
    out.plansAdded.push(l.id);
  }

  const perks = new Map(live.perks.map((p) => [p.id, p]));
  for (const p of raw.perks) {
    const l = perks.get(p.id as string);
    if (!l) continue;
    perks.delete(l.id);
    price(l.id, p.directPriceMonthly, l.directPriceMonthly);
    p.directPriceMonthly = l.directPriceMonthly;
    moved(p, l.sourceUrl);
    setOrDrop(p, "quote", l.quote);
    p.checkedAt = l.checkedAt;
  }
  for (const l of perks.values()) {
    raw.perks.push({ id: l.id, name: l.name, directPriceMonthly: l.directPriceMonthly, sourceUrl: l.sourceUrl, checkedAt: l.checkedAt, ...(l.quote ? { quote: l.quote } : {}) });
    out.perksAdded.push(l.id);
  }

  const edges = new Map(live.edges.map((e) => [key(e), e]));
  out.edgesRetired = raw.edges.filter((e) => !edges.has(key(e as { from: string; to: string }))).map((e) => key(e as { from: string; to: string }));
  raw.edges = raw.edges.filter((e) => edges.has(key(e as { from: string; to: string })));
  for (const e of raw.edges) {
    const l = edges.get(key(e as { from: string; to: string }))!;
    edges.delete(key(l));
    moved(e, l.sourceUrl);
    e.quote = l.quote;
    if (l.conditionQuote) e.conditionQuote = l.conditionQuote;
    e.checkedAt = l.checkedAt;
  }
  for (const l of edges.values()) {
    raw.edges.push({
      from: l.from,
      to: l.to,
      kind: l.kind,
      ...(l.group ? { group: l.group } : {}),
      ...(l.picks && l.picks > 1 ? { picks: l.picks } : {}),
      ...(l.tier ? { tier: l.tier } : {}),
      ...(l.duration ? { duration: l.duration } : {}),
      ...(l.condition ? { condition: l.condition } : {}),
      ...(l.conditionQuote ? { conditionQuote: l.conditionQuote } : {}),
      ...(l.note ? { note: l.note } : {}),
      sourceUrl: l.sourceUrl,
      quote: l.quote,
      checkedAt: l.checkedAt,
      ...(l.expiresAt ? { expiresAt: l.expiresAt } : {}),
    });
    out.edgesAdded.push(key(l));
  }
  raw.updatedAt = live.updatedAt;
  return out;
}

/** Too much taken down at once to merge unseen. */
export const shouldHold = (m: Merged) => m.edgesRetired.length + m.pricesRetired.length > HOLD_ABOVE;

/** The pull request's description: what changed, in words. */
export function describe(m: Merged, site: string): string {
  const list = (title: string, items: string[]) => (items.length ? [`**${title}** (${items.length}): ${items.map((i) => `\`${i}\``).join(", ")}`] : []);
  const lines = [
    ...list("New plans", m.plansAdded),
    ...list("New perks", m.perksAdded),
    ...list("New links", m.edgesAdded),
    ...list("Prices changed", m.pricesChanged),
    ...list("Prices taken down", m.pricesRetired),
    ...list("Links taken down", m.edgesRetired),
    ...(m.pagesMoved ? [`**Pages moved**: ${m.pagesMoved} source addresses updated`] : []),
  ];
  return [
    `What the refresh job changed on ${site} since the last sync. Every quote is on its page word for word, and every change was agreed by two models reading the page separately. The log is at ${new URL("/status", site)}.`,
    "",
    ...(lines.length ? lines : ["Only confirmed dates and wording."]),
  ].join("\n");
}
