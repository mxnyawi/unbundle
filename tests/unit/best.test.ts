import { describe, expect, it } from "vitest";
import { Catalogue } from "../../data/schema";
import { bestCombos, newCustomerOffers } from "../../src/lib/best";
import { indexCatalogue, pickKey } from "../../src/lib/reach";
import { fixture, fixtureInput } from "./fixture";

const ix = indexCatalogue(fixture);
const today = "2026-12-08";
const best = (wishes: string[], extra = {}) => bestCombos(ix, wishes, { today, limit: 5, ...extra });
const ids = (c: { purchases: { id: string }[] }) => c.purchases.map((p) => p.id).sort();

describe("bestCombos", () => {
  it("returns nothing for an empty wish list", () => {
    expect(best([]).combos).toEqual([]);
  });

  it("finds the cheapest mix of bundles, yearly billing and direct buys", () => {
    const r = best(["netflix", "disney-plus"]);
    // Uber One paid directly gives Disney+; yearly it is £49.99 / 12 = 417p.
    expect(ids(r.combos[0]!)).toEqual(["netflix", "uber-one"]);
    expect(r.combos[0]!.monthly).toBe(417 + 599);
    expect(r.combos[0]!.purchases.find((p) => p.id === "uber-one")!.yearly).toBe(true);
    // Club Lloyds with Disney+ as its pick, both on their own, Duo with Netflix, then Sky.
    expect(r.combos.map((c) => c.monthly)).toEqual([1016, 1099, 1598, 2099, 2400]);
    expect(r.combos[1]!.purchases.find((p) => p.id === "club-lloyds")!.picks).toEqual({
      [pickKey({ from: "club-lloyds", group: "lifestyle" })]: ["disney-plus"],
    });
    expect(r.combos[4]!.sources).toEqual([
      { id: "netflix", from: "sky-ultimate-tv" },
      { id: "disney-plus", from: "sky-ultimate-tv" },
    ]);
  });

  it("counts what you already pay for as free", () => {
    const r = best(["netflix", "disney-plus"], { owned: ["sky-ultimate-tv"] });
    expect(r.combos[0]!.monthly).toBe(0);
    expect(r.combos[0]!.purchases).toMatchObject([{ id: "sky-ultimate-tv", owned: true, monthly: 0 }]);
  });

  it("never lets one pick-one group cover two wishes", () => {
    const r = best(["netflix", "apple-music"]);
    expect(r.combos[0]!.monthly).toBe(599 + 1099);
    for (const c of r.combos) {
      const ee = c.purchases.find((p) => p.id === "ee-extras");
      if (ee) expect(ee.covers).toHaveLength(1);
    }
  });

  it("follows chains and leaves out conditions that are not met", () => {
    // Monzo Perks gives Uber One, which gives Disney+ only when paid for directly.
    const r = best(["uber-one", "railcard"]);
    expect(ids(r.combos[0]!)).toEqual(["monzo-perks"]);
    expect(r.combos[0]!.extras).toContain("greggs-treat");
    const disney = best(["disney-plus"]);
    expect(disney.combos.some((c) => ids(c).includes("monzo-perks"))).toBe(false);
  });

  it("only counts age-limited perks for people who qualify", () => {
    const young = best(["young-perk", "railcard"], { age18to24: true });
    expect(ids(young.combos[0]!)).toEqual(["monzo-perks"]);
    const older = best(["young-perk", "railcard"]);
    expect(ids(older.combos[0]!)).toEqual(["monzo-perks", "young-perk"]);
  });

  it("drops answers with a purchase that adds nothing", () => {
    for (const c of best(["netflix", "disney-plus"]).combos) {
      for (const p of c.purchases) {
        const rest = c.purchases.filter((x) => x !== p).flatMap((x) => x.covers);
        expect(["netflix", "disney-plus"].every((w) => rest.includes(w))).toBe(false);
      }
    }
  });

  it("reports wishes nothing priced can provide, and plans with no price", () => {
    const input = structuredClone(fixtureInput);
    input.plans.push({ id: "mystery", providerId: "ee", name: "Mystery plan", priceMonthly: null, sourceUrl: "https://example.com/terms", checkedAt: "2026-12-01" });
    input.perks.push({ id: "rare", name: "Rare perk", directPriceMonthly: null, sourceUrl: "https://example.com/terms", checkedAt: "2026-12-01" });
    input.edges.push(
      { from: "ee-extras", to: "rare", kind: "trial", duration: "3 months", sourceUrl: "https://example.com/terms", quote: "ee-extras includes rare", checkedAt: "2026-12-01" },
      { from: "mystery", to: "rare", kind: "included", sourceUrl: "https://example.com/terms", quote: "mystery includes rare", checkedAt: "2026-12-01" },
    );
    const r = bestCombos(indexCatalogue(Catalogue.parse(input)), ["rare", "netflix"], { today });
    expect(r.combos).toEqual([]);
    expect(r.unreachable).toEqual(["rare"]);
    expect(r.unpriced).toEqual([{ id: "mystery", covers: ["rare"] }]);
  });

  it("leaves out kinds of plan the person does not want to buy, unless they own one", () => {
    const r = best(["netflix", "disney-plus"], { exclude: ["membership", "bank"] });
    expect(r.combos.flatMap(ids)).not.toContain("uber-one");
    expect(r.combos.flatMap(ids)).not.toContain("club-lloyds");
    const owned = best(["netflix", "disney-plus"], { exclude: ["tv"], owned: ["sky-ultimate-tv"] });
    expect(ids(owned.combos[0]!)).toEqual(["sky-ultimate-tv"]);
  });

  describe("new-customer offers", () => {
    const offerIx = indexCatalogue(
      Catalogue.parse({
        ...fixtureInput,
        edges: fixtureInput.edges.map((e) =>
          e.from === "uber-one" && e.to === "disney-plus" ? { ...e, condition: ["annualBilling", "newCustomer"] } : e,
        ),
      }),
    );
    const owned = { owned: ["uber-one"], ownedAnnual: ["uber-one"], today, limit: 5 };

    it("does not count the offer unless Disney+ would be new to you", () => {
      const r = bestCombos(offerIx, ["disney-plus"], owned);
      expect(r.combos[0]!.purchases.map((p) => p.id)).not.toEqual(["uber-one"]);
      expect(r.combos[0]!.monthly).toBeGreaterThan(0);
    });

    it("counts it when you say so and already pay for Uber One yearly", () => {
      const r = bestCombos(offerIx, ["disney-plus"], { ...owned, newTo: ["disney-plus"] });
      expect(r.combos[0]!.monthly).toBe(0);
      expect(r.combos[0]!.sources).toEqual([{ id: "disney-plus", from: "uber-one" }]);
    });

    it("needs the yearly plan: monthly Uber One does not count", () => {
      const r = bestCombos(offerIx, ["disney-plus"], { owned: ["uber-one"], ownedAnnual: [], newTo: ["disney-plus"], today, limit: 5 });
      expect(r.combos[0]!.monthly).toBeGreaterThan(0);
    });

    it("lists the wishes a new-customer offer could cover, not ones you pay for", () => {
      expect(newCustomerOffers(offerIx, ["netflix", "disney-plus"], [], today).map((o) => o.id)).toEqual(["disney-plus"]);
      expect(newCustomerOffers(offerIx, ["disney-plus"], ["disney-plus"], today)).toEqual([]);
    });
  });
});
