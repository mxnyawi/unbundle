import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Catalogue } from "../../data/schema";
import { HOLD_ABOVE, mergeLive, shouldHold, type RawCatalogue } from "../../scripts/lib/merge-live";

const file = () => JSON.parse(readFileSync(new URL("../../data/catalogue.json", import.meta.url), "utf8")) as RawCatalogue;

describe("sync from the live site", () => {
  it("changes nothing when the live site has learned nothing", () => {
    const raw = file();
    const m = mergeLive(raw, Catalogue.parse(file()));
    expect(raw).toEqual(file());
    expect(m).toMatchObject({ plansAdded: [], perksAdded: [], edgesAdded: [], edgesRetired: [], pricesChanged: [], pagesMoved: 0 });
    expect(shouldHold(m)).toBe(false);
  });

  it("copies what the job found, whole, and the result is a valid catalogue", () => {
    const raw = file();
    const live = Catalogue.parse(file());
    const plan = live.plans.find((p) => p.priceMonthly !== null && p.quote)!;
    const provider = live.providers.find((p) => p.id === plan.providerId)!;
    const home = new URL(plan.sourceUrl).origin;
    live.updatedAt = "2026-12-08";
    // A new plan, a new perk, and a trial of it, all read on the provider's own page.
    live.plans.push({ id: "zz-new-plan", providerId: provider.id, name: "Zz New", priceMonthly: 1500, priceAnnual: 15000, cancelUrl: null, sourceUrl: plan.sourceUrl, quote: "Zz New costs £15.00 a month or £150 a year", checkedAt: "2026-12-08", featured: false });
    live.perks.push({ id: "zz-perk", name: "Zz Perk", directPriceMonthly: null, directPlanName: null, cancelUrl: null, sourceUrl: null, checkedAt: null });
    live.edges.push({ from: "zz-new-plan", to: "zz-perk", kind: "trial", duration: "3 months", note: "It becomes a paid subscription afterwards.", sourceUrl: plan.sourceUrl, quote: "Zz New comes with Zz Perk free for 3 months", checkedAt: "2026-12-08", expiresAt: null });
    // A moved page, a new price and a link taken down.
    plan.sourceUrl = `${home}/moved-here`;
    plan.priceMonthly = plan.priceMonthly! + 100;
    plan.quote = `${plan.name} is £${(plan.priceMonthly / 100).toFixed(2)} a month`;
    const gone = live.edges.shift()!;

    const m = mergeLive(raw, Catalogue.parse(live));
    expect(m).toMatchObject({ plansAdded: ["zz-new-plan"], perksAdded: ["zz-perk"], edgesAdded: ["zz-new-plan->zz-perk"], edgesRetired: [`${gone.from}->${gone.to}`], pricesChanged: [plan.id], pagesMoved: 1 });
    const out = Catalogue.parse(raw);
    expect(out.updatedAt).toBe("2026-12-08");
    expect(out.plans.find((p) => p.id === "zz-new-plan")).toMatchObject({ priceMonthly: 1500, priceAnnual: 15000 });
    expect(out.edges.find((e) => e.to === "zz-perk")).toMatchObject({ kind: "trial", duration: "3 months" });
    expect(out.plans.find((p) => p.id === plan.id)).toMatchObject({ sourceUrl: `${home}/moved-here`, priceMonthly: plan.priceMonthly });
    // The file keeps its own shape: nothing the schema fills in is written out.
    expect(raw.plans.at(-1)).not.toHaveProperty("featured");
    expect(raw.edges.at(-1)).not.toHaveProperty("expiresAt");
  });

  it("holds back a sync that takes a lot down at once", () => {
    const raw = file();
    const live = Catalogue.parse(file());
    live.edges.splice(0, HOLD_ABOVE + 1);
    expect(shouldHold(mergeLive(raw, live))).toBe(true);
  });
});
