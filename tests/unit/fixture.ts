import { Catalogue, type CatalogueInput } from "../../data/schema";

const src = "https://example.com/terms";
const checkedAt = "2026-12-01";
const pounds = (pence: number) => `£${(pence / 100).toFixed(2)}`;
const e = (from: string, to: string, extra: Record<string, unknown> = {}) => ({
  from,
  to,
  kind: "included" as const,
  sourceUrl: src,
  quote: `${from} includes ${to}`,
  checkedAt,
  ...extra,
});

/** Mirrors the approved design canvas so its default scenario can be asserted. */
export const fixtureInput: CatalogueInput = {
  version: 1,
  updatedAt: checkedAt,
  providers: [
    { id: "monzo", name: "Monzo", kind: "bank" },
    { id: "sky", name: "Sky", kind: "tv" },
    { id: "uber", name: "Uber", kind: "membership" },
    { id: "lloyds", name: "Lloyds", kind: "bank" },
    { id: "ee", name: "EE", kind: "mobile" },
    { id: "loop", name: "Loop", kind: "membership" },
  ],
  plans: [
    { id: "monzo-perks", providerId: "monzo", name: "Monzo Perks", priceMonthly: 900, sourceUrl: src, quote: `${pounds(900)} a month`, checkedAt },
    { id: "sky-ultimate-tv", providerId: "sky", name: "Sky Ultimate TV", priceMonthly: 2400, sourceUrl: src, quote: `${pounds(2400)} a month`, checkedAt },
    { id: "uber-one", providerId: "uber", name: "Uber One", priceMonthly: 499, priceAnnual: 4999, sourceUrl: src, quote: `${pounds(499)} a month or ${pounds(4999)} a year`, checkedAt },
    { id: "club-lloyds", providerId: "lloyds", name: "Club Lloyds", priceMonthly: 500, sourceUrl: src, quote: `${pounds(500)} a month`, checkedAt },
    { id: "ee-extras", providerId: "ee", name: "EE plan with Extras", priceMonthly: 3000, sourceUrl: src, quote: `${pounds(3000)} a month`, checkedAt },
    { id: "ee-works", providerId: "ee", name: "EE Works", priceMonthly: 4000, sourceUrl: src, quote: `${pounds(4000)} a month`, checkedAt },
    { id: "duo", providerId: "loop", name: "Duo", priceMonthly: 1500, sourceUrl: src, quote: `${pounds(1500)} a month`, checkedAt },
    { id: "loop-a", providerId: "loop", name: "Loop A", priceMonthly: 100, sourceUrl: src, quote: `${pounds(100)} a month`, checkedAt },
    { id: "loop-b", providerId: "loop", name: "Loop B", priceMonthly: 100, sourceUrl: src, quote: `${pounds(100)} a month`, checkedAt },
  ],
  perks: [
    { id: "disney-plus", name: "Disney+", directPriceMonthly: 999, sourceUrl: src, quote: `${pounds(999)} a month`, checkedAt },
    { id: "netflix", name: "Netflix", directPriceMonthly: 599, sourceUrl: src, quote: `${pounds(599)} a month`, checkedAt },
    { id: "apple-music", name: "Apple Music", directPriceMonthly: 1099, sourceUrl: src, quote: `${pounds(1099)} a month`, checkedAt },
    { id: "railcard", name: "Railcard", directPriceMonthly: null, sourceUrl: src, checkedAt },
    { id: "greggs-treat", name: "Greggs treat", directPriceMonthly: null, sourceUrl: src, checkedAt },
    { id: "cinema", name: "Cinema tickets", directPriceMonthly: null, sourceUrl: src, checkedAt },
    { id: "old-promo", name: "Old promo", directPriceMonthly: 300, sourceUrl: src, quote: `${pounds(300)} a month`, checkedAt },
    { id: "young-perk", name: "Young perk", directPriceMonthly: 200, sourceUrl: src, quote: `${pounds(200)} a month`, checkedAt },
  ],
  edges: [
    e("monzo-perks", "uber-one"),
    e("monzo-perks", "railcard"),
    e("monzo-perks", "greggs-treat"),
    e("sky-ultimate-tv", "disney-plus"),
    e("sky-ultimate-tv", "netflix"),
    e("uber-one", "disney-plus", { kind: "conditional", condition: "paidDirect" }),
    e("club-lloyds", "disney-plus", { kind: "pickOne", group: "lifestyle" }),
    e("club-lloyds", "cinema", { kind: "pickOne", group: "lifestyle" }),
    e("ee-extras", "netflix", { kind: "pickOne", group: "extras" }),
    e("ee-extras", "apple-music", { kind: "pickOne", group: "extras" }),
    e("ee-extras", "disney-plus", { kind: "trial", duration: "6 months" }),
    e("monzo-perks", "old-promo", { expiresAt: "2026-01-31" }),
    e("monzo-perks", "young-perk", { kind: "conditional", condition: "age18to24" }),
    e("ee-works", "duo", { kind: "pickOne", group: "big" }),
    e("ee-works", "netflix", { kind: "pickOne", group: "big" }),
    e("duo", "apple-music"),
    e("duo", "disney-plus"),
    e("loop-a", "loop-b"),
    e("loop-b", "loop-a"),
  ],
};

export const fixture = Catalogue.parse(fixtureInput);
