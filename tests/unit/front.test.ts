import { describe, expect, it } from "vitest";
import { layoutColumns } from "../../src/graph/layout";
import { GROUPS, groupOf } from "../../src/lib/groups";
import { headlineOf } from "../../src/lib/headline";
import { longDate } from "../../src/lib/money";
import { indexCatalogue, reach } from "../../src/lib/reach";
import { traceOf } from "../../src/lib/trace";
import { fixture } from "./fixture";

const ix = indexCatalogue(fixture);
const TODAY = "2026-12-08";
const run = (paid: string[], annual: string[] = []) => reach(ix, { paid, annual }, TODAY);

describe("yearly saving", () => {
  it("is twelve months of something paid monthly", () => {
    const r = run(["sky-ultimate-tv", "netflix"]);
    expect(r.saving).toBe(599);
    expect(r.savingYearly).toBe(599 * 12);
  });

  it("uses the yearly price of something billed yearly, not twelve rounded months", () => {
    const r = run(["monzo-perks", "uber-one"], ["uber-one"]);
    expect(r.savingYearly).toBe(4999);
    expect(r.saving * 12).not.toBe(4999);
  });

  it("adds up over every double, and is nothing without one", () => {
    expect(run(["monzo-perks", "sky-ultimate-tv", "uber-one", "netflix"]).savingYearly).toBe((499 + 599) * 12);
    expect(run(["sky-ultimate-tv"]).savingYearly).toBe(0);
  });
});

describe("headline", () => {
  it("leads with a double when there is one to cancel", () => {
    expect(headlineOf(run(["sky-ultimate-tv", "netflix"]))).toEqual({ kind: "twice", pence: 599, yearly: 7188 });
  });

  it("leads with what is included when nothing is paid twice", () => {
    expect(headlineOf(run(["sky-ultimate-tv"]))).toEqual({ kind: "included", pence: 999 + 599 });
  });

  it("counts perks that have no price, and says when there is nothing", () => {
    expect(headlineOf({ saving: 0, savingYearly: 0, includedValue: 0, includedCount: 2 })).toEqual({ kind: "count", count: 2 });
    expect(headlineOf(run([]))).toEqual({ kind: "empty" });
  });
});

describe("trace", () => {
  const names = (id: string) => [...traceOf(ix, id, TODAY).nodes].sort();

  it("shows what a plan would bring, chains included", () => {
    expect(names("monzo-perks")).toEqual(["greggs-treat", "monzo-perks", "railcard", "uber-one"]);
    expect(names("ee-works")).toEqual(["apple-music", "disney-plus", "duo", "ee-works", "netflix"]);
  });

  it("shows every plan that can bring a perk", () => {
    expect(names("netflix")).toEqual(["ee-extras", "ee-works", "netflix", "sky-ultimate-tv"]);
  });

  it("leaves out offers that have ended, and ends on a loop", () => {
    expect(names("old-promo")).toEqual(["old-promo"]);
    expect(names("loop-a")).toEqual(["loop-a", "loop-b"]);
  });
});

describe("groups", () => {
  it("keeps plans of one kind together, in the order the pages show", () => {
    const pay = layoutColumns(ix, new Set(fixture.plans.map((p) => p.id)), new Set()).pay;
    const order = pay.map((id) => GROUPS.findIndex((g) => g.id === groupOf(ix, id)));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(groupOf(ix, "netflix")).toBe("own");
  });
});

it("writes dates out in full", () => {
  expect(longDate("2026-12-08")).toBe("8 December 2026");
});
