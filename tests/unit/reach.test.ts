import { describe, expect, it } from "vitest";
import { dependentsOf, indexCatalogue, pickKey, reach, type Selection } from "../../src/lib/reach";
import { Catalogue } from "../../data/schema";
import { fixture, fixtureInput } from "./fixture";

const ix = indexCatalogue(fixture);
const TODAY = "2026-12-08";
const run = (paid: string[], extra: Partial<Selection> = {}) =>
  reach(ix, { paid, annual: [], ...extra }, TODAY);

describe("catalogue rules", () => {
  const parse = (change: (c: typeof fixtureInput) => void) => {
    const c = structuredClone(fixtureInput);
    change(c);
    return Catalogue.safeParse(c);
  };
  const messages = (r: ReturnType<typeof parse>) => (r.success ? [] : r.error.issues.map((i) => i.message));

  it("refuses a price its quote does not state", () => {
    expect(messages(parse((c) => void (c.plans[0]!.priceMonthly = 950)))[0]).toMatch(/monzo-perks: the quote does not state its monthly price/);
    expect(messages(parse((c) => void (c.plans[2]!.priceAnnual = 5999)))[0]).toMatch(/uber-one: the quote does not state its annual price/);
    expect(messages(parse((c) => void delete c.perks[0]!.quote))[0]).toMatch(/perk disney-plus: a price needs a source/);
    expect(messages(parse((c) => void (c.plans[0]!.priceMonthly = 0)))[0]).toMatch(/does not state its monthly price/);
    expect(parse((c) => void Object.assign(c.plans[0]!, { priceMonthly: 0, quote: "No monthly fee." })).success).toBe(true);
  });

  it("refuses an inclusion sourced on someone else's site", () => {
    const r = parse((c) => void (c.edges[0]!.sourceUrl = "https://www.news-site.co.uk/best-bank-perks"));
    expect(messages(r)[0]).toMatch(/news-site\.co\.uk is neither the provider's site nor the perk's/);
    expect(parse((c) => void (c.edges[0]!.sourceUrl = "https://help.example.com/perks")).success).toBe(true);
  });

  it("keeps pick-one fields on pick-one edges", () => {
    expect(messages(parse((c) => void (c.edges[0]!.picks = 2)))[0]).toMatch(/only pickOne edges take picks/);
    expect(messages(parse((c) => void (c.edges.find((e) => e.group === "extras")!.picks = 2)))[0]).toMatch(/disagree on picks/);
  });
});

describe("reach", () => {
  it("matches the design canvas default scenario: £14.98 paid twice", () => {
    const r = run(["monzo-perks", "sky-ultimate-tv", "uber-one", "disney-plus"]);
    expect(r.saving).toBe(1498);
    expect(r.nodes.get("disney-plus")!.count).toBe(3);
    expect(r.nodes.get("uber-one")!.count).toBe(2);
    expect(r.overlaps.map((n) => n.id)).toEqual(["disney-plus", "uber-one"]);
  });

  it("lights nothing for an empty selection", () => {
    const r = run([]);
    expect(r.saving).toBe(0);
    expect(r.includedCount).toBe(0);
    expect([...r.nodes.values()].some((n) => n.lit)).toBe(false);
    expect(r.edges.every((e) => e.state === "off")).toBe(true);
  });

  it("follows chains: bank -> membership", () => {
    const r = run(["monzo-perks"]);
    expect(r.nodes.get("uber-one")!.lit).toBe(true);
    expect(r.nodes.get("railcard")!.lit).toBe(true);
  });

  it("does not unlock paidDirect perks for a membership received free", () => {
    const r = run(["monzo-perks"]);
    const disney = r.nodes.get("disney-plus")!;
    expect(disney.count).toBe(0);
    const edge = r.edges.find((e) => e.edge.from === "uber-one" && e.edge.to === "disney-plus")!;
    expect(edge.state).toBe("blocked");
    expect(edge.reason).toMatch(/pay for Uber One yourself/);
  });

  it("unlocks paidDirect perks when the membership is paid for", () => {
    const r = run(["uber-one"]);
    expect(r.nodes.get("disney-plus")!.count).toBe(1);
    expect(r.nodes.get("disney-plus")!.overlap).toBe(false);
  });

  it("counts free-only perks as included but adds nothing to the saving", () => {
    const r = run(["monzo-perks", "railcard"]);
    const railcard = r.nodes.get("railcard")!;
    expect(railcard.overlap).toBe(true);
    expect(railcard.saving).toBe(0);
    expect(r.saving).toBe(0);
  });

  it("treats pick-one options as an overlap only with a real source", () => {
    const both = run(["club-lloyds", "ee-extras"]);
    // Disney+: Lloyds option + EE trial -> not an overlap; nothing paid.
    expect(both.nodes.get("disney-plus")!.overlap).toBe(false);
    const paid = run(["club-lloyds", "disney-plus"]);
    expect(paid.nodes.get("disney-plus")!.overlap).toBe(true);
    expect(paid.saving).toBe(999);
  });

  it("gives a pick-one group to the most valuable item only", () => {
    const r = run(["ee-extras", "netflix", "apple-music"]);
    expect(r.nodes.get("netflix")!.overlap).toBe(true);
    expect(r.nodes.get("apple-music")!.overlap).toBe(true);
    expect(r.nodes.get("apple-music")!.saving).toBe(1099);
    expect(r.nodes.get("netflix")!.saving).toBe(0);
    expect(r.saving).toBe(1099);
  });

  it("prefers a plain inclusion over spending a pick", () => {
    const r = run(["ee-extras", "sky-ultimate-tv", "netflix", "apple-music"]);
    // Netflix is covered by Sky, so EE's pick goes to Apple Music.
    expect(r.saving).toBe(599 + 1099);
  });

  it("shows trials but never counts them", () => {
    const r = run(["ee-extras", "disney-plus"]);
    const disney = r.nodes.get("disney-plus")!;
    expect(disney.lit).toBe(true);
    expect(disney.via.map((v) => v.state)).toEqual(["trial"]);
    expect(disney.count).toBe(1);
    expect(r.saving).toBe(0);
  });

  it("drops edges past expiresAt", () => {
    const r = run(["monzo-perks", "old-promo"]);
    expect(r.nodes.get("old-promo")!.overlap).toBe(false);
    const before = reach(ix, { paid: ["monzo-perks", "old-promo"], annual: [] }, "2026-01-15");
    expect(before.nodes.get("old-promo")!.overlap).toBe(true);
  });

  it("applies the 18 to 24 condition only when set", () => {
    expect(run(["monzo-perks", "young-perk"]).saving).toBe(0);
    expect(run(["monzo-perks", "young-perk"], { age18to24: true }).saving).toBe(200);
  });

  it("uses the annual price when billed yearly", () => {
    const r = run(["monzo-perks", "uber-one"], { annual: ["uber-one"] });
    expect(r.nodes.get("uber-one")!.saving).toBe(Math.round(4999 / 12));
  });

  it("values what is included, one pick per group, as a floor", () => {
    // Sky: Disney+ 9.99 + Netflix 5.99. EE extras: best of Netflix/Apple Music = 10.99.
    const r = run(["sky-ultimate-tv", "ee-extras"]);
    expect(r.includedValue).toBe(999 + 599 + 1099);
    // Monzo: Uber One 4.99; Railcard and Greggs have no price.
    expect(run(["monzo-perks"]).includedValue).toBe(499);
  });

  it("counts what an unchosen option would bring only if the pick is spent on it", () => {
    // EE Works lets you pick Duo or Netflix. Duo brings Apple Music and Disney+.
    const open = run(["ee-works"]);
    const viaDuo = open.edges.find((e) => e.edge.from === "duo" && e.edge.to === "apple-music")!;
    expect(viaDuo.state).toBe("option");
    expect(viaDuo.reason).toBe("Only if you pick Duo");
    // One pick: you hold one thing, worth the dearest option on its own.
    expect(open.includedCount).toBe(1);
    expect(open.includedValue).toBe(1500);

    // One pick cannot cover both Netflix and what Duo brings: save the larger.
    const r = run(["ee-works", "apple-music", "netflix"]);
    expect(r.saving).toBe(1099);
    expect(r.nodes.get("apple-music")!.saving).toBe(1099);
    expect(r.nodes.get("netflix")!.saving).toBe(0);

    // But one pick of Duo covers everything Duo brings.
    expect(run(["ee-works", "apple-music", "disney-plus"]).saving).toBe(1099 + 999);

    // Once Duo is picked, its perks are plain inclusions.
    const picked = run(["ee-works", "apple-music"], { picks: { "ee-works#big": ["duo"] } });
    expect(picked.edges.find((e) => e.edge.from === "duo" && e.edge.to === "apple-music")!.state).toBe("active");
    expect(picked.saving).toBe(1099);
    expect(picked.includedCount).toBe(3);
  });

  it("never values the same item twice across pick-one groups", () => {
    // Both groups offer Netflix (£5.99); it is counted once, then the next dearest.
    const r = run(["ee-extras", "ee-works"]);
    expect(r.includedCount).toBe(2);
    expect(r.includedValue).toBe(1500 + 1099);
  });

  it("terminates on cycles", () => {
    const r = run(["loop-a"]);
    expect(r.nodes.get("loop-b")!.lit).toBe(true);
    expect(r.nodes.get("loop-a")!.count).toBe(2);
  });

  it("ignores unknown ids", () => {
    const r = run(["nope", "monzo-perks"]);
    expect(r.nodes.has("nope")).toBe(false);
    expect(r.nodes.get("railcard")!.lit).toBe(true);
  });

  it("lists perks that depend on paying for a membership yourself", () => {
    const r = run(["uber-one"]);
    expect(dependentsOf(r, ix, "uber-one").map((d) => d.edge.to)).toEqual(["disney-plus"]);
  });

  it("honours the option a person picked and blocks the rest of its group", () => {
    const key = pickKey({ from: "ee-extras", group: "extras" });
    const r = run(["ee-extras", "netflix"], { picks: { [key]: ["netflix"] } });
    const netflix = r.edges.find((e) => e.edge.from === "ee-extras" && e.edge.to === "netflix")!;
    const music = r.edges.find((e) => e.edge.from === "ee-extras" && e.edge.to === "apple-music")!;
    expect(netflix.state).toBe("active");
    expect(music.state).toBe("blocked");
    expect(music.reason).toBe("You picked something else");
    // A chosen option is a plain inclusion, so paying for it too is a full double.
    expect(r.nodes.get("netflix")!.overlap).toBe(true);
    expect(r.saving).toBe(599);
    expect(r.nodes.get("apple-music")!.count).toBe(0);
  });

  describe("new-customer offers", () => {
    // Uber One's Disney+ offer: annual, paid to Uber, and new to Disney+.
    const offer = indexCatalogue(
      Catalogue.parse({
        ...fixtureInput,
        edges: fixtureInput.edges.map((e) =>
          e.from === "uber-one" && e.to === "disney-plus" ? { ...e, condition: ["annualBilling", "newCustomer"] } : e,
        ),
      }),
    );
    const edge = (sel: Selection) =>
      reach(offer, sel, TODAY).edges.find((e) => e.edge.from === "uber-one" && e.edge.to === "disney-plus")!;

    it("shows the offer but never counts it for someone not marked new", () => {
      const r = edge({ paid: ["uber-one"], annual: ["uber-one"] });
      expect(r.state).toBe("trial");
      expect(r.reason).toBe("New customers only");
    });

    it("counts it once the person says it would be new to them", () => {
      expect(edge({ paid: ["uber-one"], annual: ["uber-one"], newTo: ["disney-plus"] }).state).toBe("active");
    });

    it("still needs every other condition", () => {
      const monthly = edge({ paid: ["uber-one"], annual: [], newTo: ["disney-plus"] });
      expect(monthly.state).toBe("blocked");
      expect(monthly.reason).toBe("Uber One annual plan only");
      // Through Monzo, Uber One is not paid to Uber, so the offer does not apply.
      expect(edge({ paid: ["monzo-perks"], annual: [], newTo: ["disney-plus"] }).state).toBe("blocked");
    });

    it("never treats something you pay for as new to you", () => {
      const r = reach(offer, { paid: ["uber-one", "disney-plus"], annual: ["uber-one"], newTo: ["disney-plus"] }, TODAY);
      expect(r.edges.find((e) => e.edge.from === "uber-one" && e.edge.to === "disney-plus")!.state).toBe("trial");
      expect(r.nodes.get("disney-plus")!.overlap).toBe(false);
    });
  });
});
