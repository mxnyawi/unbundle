import { describe, expect, it } from "vitest";
import { Catalogue } from "../../data/schema";
import { attention, HAND_CHECK_DAYS, MODEL_FAILURES, notes } from "../../worker/refresh/health";
import { emptySource, emptyState, type RefreshState } from "../../worker/refresh/state";

const URL_A = "https://acme.example/plans";
const catalogue = Catalogue.parse({
  version: 1,
  updatedAt: "2026-12-08",
  providers: [{ id: "acme", name: "Acme", kind: "mobile" }],
  plans: [{ id: "acme-max", providerId: "acme", name: "Acme Max", priceMonthly: 1000, sourceUrl: URL_A, quote: "Acme Max costs £10.00 a month", checkedAt: "2026-10-01" }],
  perks: [],
  edges: [],
});
const now = new Date("2026-12-08T12:00:00Z");
const live: { from: "live" | "bundled"; why: string } = { from: "live", why: "" };
const well = (): RefreshState => ({ ...emptyState(), lastRunAt: "2026-12-08T11:50:00Z", publishedDay: "2026-12-08" });
const codes = (s: RefreshState, served = live) => attention(s, catalogue, served, now).map((a) => a.code);

describe("what needs a person", () => {
  it("is nothing while the job runs and publishes", () => {
    expect(codes(well())).toEqual([]);
  });

  it("is a job that has stopped, or never started", () => {
    expect(codes({ ...well(), lastRunAt: "2026-12-08T06:00:00Z" })).toEqual(["stalled"]);
    expect(codes(emptyState())).toEqual(["stalled"]);
  });

  it("is live data that will not rebuild, with the reason", () => {
    const s = { ...well(), publishedDay: "2026-12-05" };
    s.log.push({ at: "2026-12-08T00:10:00Z", key: "catalogue", url: "", change: "invalid", detail: "The rebuilt catalogue failed validation." });
    expect(attention(s, catalogue, live, now)).toEqual([{ code: "unpublished", detail: "The live data was last rebuilt on 2026-12-05. The rebuilt catalogue failed validation." }]);
    // Yesterday's rebuild is still fine just after midnight.
    expect(codes({ ...well(), publishedDay: "2026-12-07" })).toEqual([]);
  });

  it("is a store that cannot be read, but not the wait after a deploy", () => {
    expect(codes(well(), { from: "bundled", why: "the store could not be read" })).toEqual(["store"]);
    expect(codes(well(), { from: "bundled", why: "waiting for the refresh job to rebuild after a deploy" })).toEqual([]);
  });

  it("is models that have stopped answering", () => {
    const s = well();
    s.ai.failed = MODEL_FAILURES;
    expect(codes(s)).toEqual(["models"]);
  });

  it("is a quote the job has never managed to read, once a person's check is old", () => {
    const s = well();
    s.sources[URL_A] = { ...emptySource(), state: "review" };
    s.claims["plan:acme-max"] = { quote: "Acme Max costs £10.00 a month", confirmedAt: null, missingSince: "2026-12-01" };
    expect(attention(s, catalogue, live, now)).toEqual([{ code: "unreadable", detail: `The job cannot find the quote for plan:acme-max on ${URL_A}, and a person last checked 68 days ago.` }]);
    expect(notes(s, now).neverRead).toBe(1);
    // One it has read before is the job's to take down, not a person's.
    s.claims["plan:acme-max"]!.confirmedAt = "2026-11-30";
    expect(codes(s)).toEqual([]);
  });

  it("is a page that refuses the job, once a person's check is old", () => {
    const s = well();
    s.sources[URL_A] = { ...emptySource(), state: "blocked" };
    // Checked by hand 68 days ago.
    expect(HAND_CHECK_DAYS).toBeLessThanOrEqual(68);
    expect(codes(s)).toEqual(["blocked"]);
    const fresh = Catalogue.parse({ ...catalogue, plans: [{ ...catalogue.plans[0]!, checkedAt: "2026-12-01" }] });
    expect(attention(s, fresh, live, now)).toEqual([]);
    expect(notes(s, now).blocked).toBe(1);
  });
});
