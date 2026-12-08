import { describe, expect, it } from "vitest";
import { indexCatalogue, reach } from "../../src/lib/reach";
import { paidPerks, routesTo, sourceCards, subscriptions, type Branch, type Choice, type Item } from "../../src/lib/tree";
import { fixture } from "./fixture";

const ix = indexCatalogue(fixture);
const TODAY = "2026-12-08";
const run = (paid: string[], extra: { age18to24?: boolean } = {}) => {
  const result = reach(ix, { paid, annual: [], ...extra }, TODAY);
  return { result, cards: sourceCards(ix, result, paid) };
};
const find = (items: Item[], id: string) => items.find((b): b is Branch => b.kind === "branch" && b.id === id)!;

describe("tree", () => {
  it("draws one card per plan you pay for, newest first, skipping perks", () => {
    const { cards } = run(["monzo-perks", "sky-ultimate-tv", "disney-plus"]);
    expect(cards.map((c) => c.id)).toEqual(["sky-ultimate-tv", "monzo-perks"]);
    expect(paidPerks(ix, ["monzo-perks", "disney-plus"])).toEqual(["disney-plus"]);
  });

  it("nests a chain, and says a pay-yourself perk does not come through it", () => {
    const { cards } = run(["monzo-perks"]);
    const uber = find(cards[0]!.items, "uber-one");
    expect(uber.applies).toBe(true);
    const disney = find(uber.children, "disney-plus");
    expect(disney.applies).toBe(false);
    expect(disney.note).toBe("Not through this plan");
  });

  it("matches the canvas scenario: Disney+ applies on Uber One's own card, not through Monzo", () => {
    const { result, cards } = run(["monzo-perks", "sky-ultimate-tv", "uber-one", "disney-plus"]);
    const own = cards.find((c) => c.id === "uber-one")!;
    expect(find(own.items, "disney-plus").applies).toBe(true);
    const viaMonzo = find(cards.find((c) => c.id === "monzo-perks")!.items, "uber-one");
    expect(find(viaMonzo.children, "disney-plus").applies).toBe(false);

    const routes = routesTo(result, "disney-plus");
    expect(routes.map((r) => r.from)).toEqual(expect.arrayContaining(["sky-ultimate-tv", "uber-one", null]));
    expect(routes).toHaveLength(3);
  });

  it("names the plan that brings a free membership", () => {
    const { result } = run(["monzo-perks", "uber-one"]);
    // Uber One is paid for and also arrives through Monzo Perks.
    const routes = routesTo(result, "uber-one");
    expect(routes).toEqual([
      { from: "monzo-perks", through: null, edge: expect.anything() },
      { from: null, through: null, edge: null },
    ]);
  });

  it("puts what applies first and labels choices, trials and conditions", () => {
    const lloyds = run(["club-lloyds"]).cards[0]!;
    expect(lloyds.items).toHaveLength(1);
    const choice = lloyds.items[0] as Choice;
    expect(choice).toMatchObject({ kind: "choice", label: "Pick one of 2", applies: true });
    expect(choice.options.map((b) => b.id).sort()).toEqual(["cinema", "disney-plus"]);
    expect(choice.options.every((b) => b.note === null)).toBe(true);

    const ee = run(["ee-extras"]).cards[0]!;
    expect(ee.items.map((i) => i.kind)).toEqual(["choice", "branch"]);
    expect(find(ee.items, "disney-plus").note).toBe("Trial, 6 months");

    const young = find(run(["monzo-perks"]).cards[0]!.items, "young-perk");
    expect(young.applies).toBe(false);
    expect(young.note).toBeTruthy();
    expect((run(["monzo-perks"]).cards[0]!.items.at(-1) as Branch).id).toBe("young-perk");
    expect(find(run(["monzo-perks"], { age18to24: true }).cards[0]!.items, "young-perk").applies).toBe(true);
  });

  it("leaves out expired promotions and survives cycles", () => {
    const monzo = run(["monzo-perks"]).cards[0]!;
    expect(find(monzo.items, "old-promo")).toBeUndefined();
    const loop = run(["loop-a"]).cards[0]!;
    const b = loop.items[0] as Branch;
    expect(b.id).toBe("loop-b");
    // The way back is shown once and goes no further.
    expect(find(b.children, "loop-a").children).toEqual([]);
  });

  it("offers every subscription you can pay for on its own, most included first", () => {
    const subs = subscriptions(ix);
    const into = (id: string) => ix.incoming.get(id)?.length ?? 0;
    // Memberships other plans include, and perks with a price of their own.
    for (const p of fixture.plans) expect(subs.includes(p.id)).toBe(into(p.id) > 0);
    for (const p of fixture.perks) expect(subs.includes(p.id)).toBe(p.directPriceMonthly != null);
    expect(subs).toContain("netflix");
    expect(subs).toContain("uber-one");
    expect(subs).not.toContain("sky-ultimate-tv");
    expect(new Set(subs).size).toBe(subs.length);
    for (let i = 1; i < subs.length; i++) expect(into(subs[i - 1]!)).toBeGreaterThanOrEqual(into(subs[i]!));
  });
});
