import { describe, expect, it } from "vitest";
import { Catalogue, type CatalogueInput } from "../../data/schema";
import { accept, Answer, excerpt, namesPerk, parseAnswer, type Ask } from "../../worker/refresh/ai";
import { DEFAULT_VERIFY_MODEL, settle } from "../../worker/refresh/verify";
import { claimsOf, judge } from "../../worker/refresh/claims";
import { applyOverlay, finalise } from "../../worker/refresh/live";
import { MAX_FAILURES, runRefresh, type RefreshEnv } from "../../worker/refresh/run";
import { emptyState, LIVE_KEY, STATE_KEY, type RefreshState } from "../../worker/refresh/state";
import { hasQuote, htmlToText, loose, nearest, quoteStatesPrice } from "../../worker/refresh/text";

const A = "https://acme.example/plans";
const B = "https://flixo.example/prices";
const PDF = "https://acme.example/terms.pdf";

function base(): Catalogue {
  const input: CatalogueInput = {
    version: 1,
    updatedAt: "2026-11-01",
    providers: [{ id: "acme", name: "Acme", kind: "mobile" }],
    plans: [
      { id: "acme-max", providerId: "acme", name: "Acme Max", priceMonthly: 1000, sourceUrl: A, quote: "Acme Max costs £10.00 a month", checkedAt: "2026-11-01" },
      { id: "acme-lite", providerId: "acme", name: "Acme Lite", priceMonthly: 500, sourceUrl: PDF, quote: "Lite plan £5 per month", checkedAt: "2026-11-01" },
    ],
    perks: [
      { id: "flixo", name: "Flixo", directPriceMonthly: 799, directPlanName: "Standard", sourceUrl: B, quote: "Flixo Standard is £7.99 a month", checkedAt: "2026-11-01" },
      { id: "tunely", name: "Tunely Music", directPriceMonthly: null, sourceUrl: null, checkedAt: null },
    ],
    edges: [
      { from: "acme-max", to: "flixo", kind: "included", sourceUrl: A, quote: "Every Acme Max plan includes Flixo Standard", checkedAt: "2026-11-01" },
    ],
  };
  return Catalogue.parse(input);
}

const page = (body: string) => `<html><head><script>var x = "hidden";</script></head><body>${body}</body></html>`;
const pageA = page("<h1>Acme Max</h1><p>Acme Max costs £10.00 a month.</p><p>Every Acme Max plan includes Flixo Standard.</p>");
const pageB = page("<p>Flixo Standard is £7.99 a month.</p>");

type Site = Record<string, { status?: number; body?: string; type?: string }>;
function fakeFetch(site: Site, calls: string[] = []): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    const s = site[url];
    if (!s) return new Response("not found", { status: 404 });
    return new Response(s.body ?? "", { status: s.status ?? 200, headers: { "content-type": s.type ?? "text/html" } });
  }) as typeof fetch;
}

function memoryKV() {
  const store = new Map<string, string>();
  const kv = {
    store,
    writes: 0,
    async get(key: string, opts?: string | { type?: string }) {
      const v = store.get(key);
      if (v === undefined) return null;
      const type = typeof opts === "string" ? opts : opts?.type;
      return type === "json" ? JSON.parse(v) : v;
    },
    async put(key: string, value: string, _opts?: { metadata?: unknown }) {
      kv.writes++;
      store.set(key, value);
    },
  };
  return kv;
}

type Checks = { id: string; statement: string; passage_pointed_to: string; read_prices: boolean }[];
const checksIn = (prompt: string): Checks => JSON.parse(prompt.slice(prompt.indexOf('{"page"'), prompt.indexOf("\n\nPage text:"))).checks;
const pence = (s: string | undefined) => (s ? Math.round(Number(s) * 100) : null);

/** A reviewer that agrees, and reads prices off the passage it was pointed to. */
const agrees = (prompt: string) => ({
  checks: checksIn(prompt).map((c) => ({
    id: c.id,
    supported: true,
    price_pence: c.read_prices ? pence(/£(\d+(?:\.\d\d)?)(?: a| per)? ?(?:month|pm)/.exec(c.passage_pointed_to)?.[1]) : null,
    price_annual_pence: c.read_prices ? pence(/£(\d+(?:\.\d\d)?)(?: a| per) year/.exec(c.passage_pointed_to)?.[1]) : null,
  })),
});

function fakeAI(answer: (prompt: string) => unknown, markdown = "Lite plan | £5 per month", review: (prompt: string) => unknown = agrees) {
  const ai = {
    runs: 0,
    reviews: 0,
    async run(model: string, input: { messages: { content: string }[] }) {
      const prompt = input.messages.map((m) => m.content).join("\n");
      if (model === DEFAULT_VERIFY_MODEL) {
        ai.reviews++;
        return review(prompt);
      }
      ai.runs++;
      return answer(prompt);
    },
    async toMarkdown() {
      return [{ format: "markdown", data: markdown }];
    },
  };
  return ai;
}

function env(kv = memoryKV(), ai?: ReturnType<typeof fakeAI>, extra: Partial<RefreshEnv> = {}) {
  return { FRESHNESS: kv as unknown as KVNamespace, AI: ai, SOURCE_BATCH: "10", ...extra } as RefreshEnv;
}

const state = async (kv: ReturnType<typeof memoryKV>) => JSON.parse(kv.store.get(STATE_KEY)!) as RefreshState;
const live = (kv: ReturnType<typeof memoryKV>) => Catalogue.parse(JSON.parse(kv.store.get(LIVE_KEY)!));
const day = (d: string) => new Date(`${d}T06:00:00Z`);

describe("text matching", () => {
  it("compares words, not punctuation, case or markup", () => {
    const text = loose(htmlToText("<p>It’s included with <b>Perks</b>.&nbsp;Later, a Railcard every year.</p>"));
    expect(hasQuote(text, "it's INCLUDED with perks")).toBe(true);
    expect(hasQuote(text, "It's included with Perks … a Railcard every year")).toBe(true);
    expect(hasQuote(text, "Netflix is included")).toBe(false);
    expect(hasQuote(text, "included with Per")).toBe(false);
  });

  it("finds a price however the page writes it", () => {
    expect(quoteStatesPrice("Sky Cinema: £14pm extra", 1400)).toBe(true);
    expect(quoteStatesPrice("just £9.99 per month", 999)).toBe(true);
    expect(quoteStatesPrice("from £9 a month", 900)).toBe(true);
    expect(quoteStatesPrice("from £19 a month", 900)).toBe(false);
    expect(quoteStatesPrice("£9.99 a month", 900)).toBe(false);
  });
});

describe("refresh run", () => {
  it("confirms claims whose quotes are still on the page and publishes the date", async () => {
    const kv = memoryKV();
    const r = await runRefresh(env(kv), base(), day("2026-12-08"), fakeFetch({ [A]: { body: pageA }, [B]: { body: pageB }, [PDF]: { type: "application/pdf" } }));
    expect(r.valid).toBe(true);
    const c = live(kv);
    expect(c.edges[0]!.checkedAt).toBe("2026-12-08");
    expect(c.plans.find((p) => p.id === "acme-max")!.checkedAt).toBe("2026-12-08");
    expect(c.updatedAt).toBe("2026-12-08");
    // No AI binding: the PDF cannot be read, so its claim is not confirmed.
    expect(c.plans.find((p) => p.id === "acme-lite")!.checkedAt).toBe("2026-11-01");
  });

  it("reads PDFs through Workers AI toMarkdown", async () => {
    const kv = memoryKV();
    const prompts: string[] = [];
    const ai = fakeAI((prompt) => (prompts.push(prompt), {}));
    await runRefresh(env(kv, ai), base(), day("2026-12-08"), fakeFetch({ [A]: { body: pageA }, [B]: { body: pageB }, [PDF]: { type: "application/pdf" } }));
    expect(live(kv).plans.find((p) => p.id === "acme-lite")!.checkedAt).toBe("2026-12-08");
    // Every quote matched, so the model was only asked to look for new perks.
    expect(prompts.every((p) => p.includes('"claims_to_check":[]'))).toBe(true);
  });

  it("counts a failed PDF conversion as a failed read, not a crash", async () => {
    const kv = memoryKV();
    const ai = fakeAI(() => ({}));
    ai.toMarkdown = async () => {
      throw new Error("AI unavailable");
    };
    const r = await runRefresh(env(kv, ai), base(), day("2026-12-08"), fakeFetch({ [A]: { body: pageA }, [B]: { body: pageB }, [PDF]: { type: "application/pdf" } }));
    expect(r.valid).toBe(true);
    expect((await state(kv)).sources[PDF]).toMatchObject({ failures: 1, reason: "PDF conversion failed: AI unavailable" });
  });

  it("rejects a replacement quote the page does not contain", async () => {
    const kv = memoryKV();
    const changed = page("<p>Acme Max costs £10.00 a month.</p><p>Acme Max now comes with Flixo Basic.</p>");
    const ai = fakeAI(() => ({ claims: [{ id: "edge:acme-max->flixo", verdict: "still_true", quote: "Acme Max includes Flixo Standard at no extra cost" }] }));
    await runRefresh(env(kv, ai), base(), day("2026-12-08"), fakeFetch({ [A]: { body: changed }, [B]: { body: pageB } }));
    const s = await state(kv);
    expect(ai.runs).toBe(1);
    expect(s.overlay).toEqual({});
    expect(s.claims["edge:acme-max->flixo"]!.missingSince).toBe("2026-12-08");
    expect(s.sources[A]!.state).toBe("review");
    expect(live(kv).edges[0]!.quote).toBe("Every Acme Max plan includes Flixo Standard");
  });

  it("accepts new wording the page proves, and serves it live", async () => {
    const kv = memoryKV();
    const changed = page("<p>Acme Max costs £10.00 a month.</p><p>Flixo Standard is part of every Acme Max plan, on us.</p>");
    const ai = fakeAI(() => ({ claims: [{ id: "edge:acme-max->flixo", verdict: "still_true", quote: "Flixo Standard is part of every Acme Max plan, on us." }] }));
    await runRefresh(env(kv, ai), base(), day("2026-12-08"), fakeFetch({ [A]: { body: changed }, [B]: { body: pageB } }));
    const s = await state(kv);
    expect(s.overlay["edge:acme-max->flixo"]).toMatchObject({ base: "Every Acme Max plan includes Flixo Standard" });
    expect(s.sources[A]!.state).toBe("ok");
    expect(live(kv).edges[0]).toMatchObject({ quote: "Flixo Standard is part of every Acme Max plan, on us.", checkedAt: "2026-12-08" });
    expect(s.log.some((l) => l.change === "requoted")).toBe(true);
  });

  it("changes a price only when the new price is in the quote", async () => {
    const raised = page("<p>Acme Max costs £12.00 a month.</p><p>Every Acme Max plan includes Flixo Standard.</p>");
    const say = (quote: string) => () => ({ claims: [{ id: "plan:acme-max", verdict: "changed", quote, price_pence: 1200 }] });

    const kv1 = memoryKV();
    await runRefresh(env(kv1, fakeAI(say("Every Acme Max plan includes Flixo Standard."))), base(), day("2026-12-08"), fakeFetch({ [A]: { body: raised } }));
    expect(live(kv1).plans.find((p) => p.id === "acme-max")!.priceMonthly).toBe(1000);

    const kv2 = memoryKV();
    await runRefresh(env(kv2, fakeAI(say("Acme Max costs £12.00 a month."))), base(), day("2026-12-08"), fakeFetch({ [A]: { body: raised } }));
    expect(live(kv2).plans.find((p) => p.id === "acme-max")).toMatchObject({ priceMonthly: 1200, quote: "Acme Max costs £12.00 a month." });
  });

  it("takes a claim down after 14 days missing, and only then", async () => {
    const kv = memoryKV();
    const gone = page("<p>Acme Max costs £10.00 a month.</p>");
    const site = fakeFetch({ [A]: { body: gone }, [B]: { body: pageB } });
    // The job read the quote once, the day before it went.
    await runRefresh(env(kv), base(), day("2026-11-30"), fakeFetch({ [A]: { body: pageA }, [B]: { body: pageB } }));
    await runRefresh(env(kv), base(), day("2026-12-01"), site);
    await runRefresh(env(kv), base(), day("2026-12-14"), site);
    expect(live(kv).edges).toHaveLength(1);
    await runRefresh(env(kv), base(), day("2026-12-15"), site);
    expect(live(kv).edges).toHaveLength(0);
    expect((await state(kv)).log.some((l) => l.change === "retired")).toBe(true);
    // The wording comes back: so does the claim.
    await runRefresh(env(kv), base(), day("2026-12-16"), fakeFetch({ [A]: { body: pageA } }));
    expect(live(kv).edges).toHaveLength(1);
  });

  it("does not take a claim down on one bad read followed by refusals", async () => {
    const kv = memoryKV();
    const gone = page("<p>Acme Max costs £10.00 a month.</p>");
    await runRefresh(env(kv), base(), day("2026-12-01"), fakeFetch({ [A]: { body: pageA }, [B]: { body: pageB } }));
    await runRefresh(env(kv), base(), day("2026-12-01"), fakeFetch({ [A]: { body: gone }, [B]: { body: pageB } }));
    // The page then refuses us for a fortnight: nothing new was learned.
    const refused = fakeFetch({ [A]: { status: 403 }, [B]: { body: pageB } });
    await runRefresh(env(kv), base(), day("2026-12-10"), refused);
    await runRefresh(env(kv), base(), day("2026-12-20"), refused);
    expect(live(kv).edges).toHaveLength(1);
    // Read again, still missing: now it goes.
    await runRefresh(env(kv), base(), day("2026-12-21"), fakeFetch({ [A]: { body: gone }, [B]: { body: pageB } }));
    expect(live(kv).edges).toHaveLength(0);
  });

  it("never takes down a quote it has not once managed to read, and records what it reads instead", async () => {
    const kv = memoryKV();
    // The page states the price in a table the reader lays out another way.
    const table = page("<p>Acme Max</p><p>monthly cost £10.00 for 24 months</p><p>Every Acme Max plan includes Flixo Standard.</p>");
    const site = fakeFetch({ [A]: { body: table }, [B]: { body: pageB } });
    for (const d of ["2026-12-01", "2026-12-15", "2026-12-30"]) await runRefresh(env(kv), base(), day(d), site);
    const s = await state(kv);
    expect(s.claims["plan:acme-max"]).toMatchObject({ confirmedAt: null, missingSince: "2026-12-01", near: expect.stringContaining("monthly cost £10 00 for 24 months") });
    expect(live(kv).plans.find((p) => p.id === "acme-max")!.priceMonthly).toBe(1000);
    expect(s.log.some((l) => l.change === "retired")).toBe(false);
    expect(nearest("nothing like it here", "Acme Max costs £10.00 a month", 1000)).toBeNull();
  });

  it("leaves a page that keeps refusing alone for a day", async () => {
    const kv = memoryKV();
    const calls: string[] = [];
    const refused = fakeFetch({ [A]: { status: 403 }, [B]: { body: pageB } }, calls);
    const at = (time: string) => new Date(`2026-12-01T${time}:00Z`);
    for (const time of ["06:00", "06:10", "06:20"]) await runRefresh(env(kv), base(), at(time), refused);
    expect((await state(kv)).sources[A]!.state).toBe("blocked");
    const asked = () => calls.filter((u) => u === A).length;
    expect(asked()).toBe(3);
    await runRefresh(env(kv), base(), at("06:30"), refused);
    await runRefresh(env(kv), base(), at("18:00"), refused);
    expect(asked()).toBe(3);
    // One more try the next day, in case it has opened up.
    await runRefresh(env(kv), base(), new Date("2026-12-02T06:30:00Z"), refused);
    expect(asked()).toBe(4);
  });

  it("asks for a page plainly, since some sites refuse a request that accepts anything", async () => {
    let sent: Record<string, string> = {};
    const fetcher = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      sent = init?.headers as Record<string, string>;
      return new Response(pageA, { headers: { "content-type": "text/html" } });
    }) as typeof fetch;
    await runRefresh(env(memoryKV()), base(), day("2026-12-01"), fetcher);
    expect(sent.accept).toMatch(/^text\/html/);
    expect(sent["accept-language"]).toMatch(/^en-GB/);
    expect(sent["user-agent"]).toMatch(/^unbundle-freshness/);
  });

  it("treats a redirect to another site as a page it could not read", async () => {
    const kv = memoryKV();
    const elsewhere = (async (input: RequestInfo | URL) => {
      const res = new Response(page("<p>Please sign in to continue.</p>"), { headers: { "content-type": "text/html" } });
      if (String(input) === A) Object.defineProperty(res, "url", { value: "https://login.other.example/sso" });
      return res;
    }) as typeof fetch;
    await runRefresh(env(kv), base(), day("2026-12-01"), elsewhere);
    const s = await state(kv);
    expect(s.sources[A]!.reason).toBe("redirected to another site");
    expect(s.claims["edge:acme-max->flixo"]).toBeUndefined();
  });

  it("checks a yearly price as well as the monthly one", () => {
    const c = base();
    Object.assign(c.plans[0]!, { priceAnnual: 10000, quote: "Acme Max costs £10.00 a month or £100 a year" });
    const plan = claimsOf(Catalogue.parse(c)).find((x) => x.key === "plan:acme-max")!;
    expect(judge(plan, loose("Acme Max costs £10.00 a month or £100 a year"))).toBe("confirmed");
    expect(judge({ ...plan, penceAnnual: 11000 }, loose("Acme Max costs £10.00 a month or £100 a year"))).toBe("missing");
    expect(quoteStatesPrice("Unlock a world of benefits with no monthly fee.", 0)).toBe(true);
    expect(quoteStatesPrice("Free railcard for four years", 0)).toBe(false);
  });

  it("checks a condition quote too, rewords it, but never takes the edge down over it", async () => {
    const withCondition = (): Catalogue => {
      const c = base();
      c.edges[0] = { ...c.edges[0]!, kind: "conditional", condition: "newCustomer", conditionQuote: "Only for people new to Flixo" };
      return Catalogue.parse(c);
    };
    expect(claimsOf(withCondition()).map((c) => c.key)).toContain("edge:acme-max->flixo#condition");

    // The condition's wording has gone for weeks: the edge stays.
    const kv = memoryKV();
    const site = fakeFetch({ [A]: { body: pageA }, [B]: { body: pageB } });
    await runRefresh(env(kv), withCondition(), day("2026-12-01"), site);
    await runRefresh(env(kv), withCondition(), day("2026-12-20"), site);
    expect((await state(kv)).claims["edge:acme-max->flixo#condition"]!.missingSince).toBe("2026-12-01");
    expect(live(kv).edges).toHaveLength(1);

    // New wording that names the perk is accepted and served.
    const kv2 = memoryKV();
    const reworded = page("<p>Acme Max costs £10.00 a month.</p><p>Every Acme Max plan includes Flixo Standard.</p><p>Open to anyone without a Flixo plan today.</p>");
    const ai = fakeAI(() => ({ claims: [{ id: "edge:acme-max->flixo#condition", verdict: "still_true", quote: "Open to anyone without a Flixo plan today." }] }));
    await runRefresh(env(kv2, ai), withCondition(), day("2026-12-08"), fakeFetch({ [A]: { body: reworded }, [B]: { body: pageB } }));
    expect(live(kv2).edges[0]).toMatchObject({ quote: "Every Acme Max plan includes Flixo Standard", conditionQuote: "Open to anyone without a Flixo plan today." });
  });

  it("asks a blocked page once per run and hands it to a person, changing nothing", async () => {
    const kv = memoryKV();
    const calls: string[] = [];
    const site = fakeFetch({ [A]: { status: 403 }, [B]: { body: pageB } }, calls);
    for (let i = 0; i < MAX_FAILURES; i++) await runRefresh(env(kv), base(), day(`2026-12-0${i + 1}`), site);
    expect(calls.filter((u) => u === A)).toHaveLength(MAX_FAILURES);
    const s = await state(kv);
    expect(s.sources[A]).toMatchObject({ state: "blocked", failures: MAX_FAILURES, reason: "HTTP 403" });
    expect(s.claims["edge:acme-max->flixo"]).toBeUndefined();
    expect(live(kv).edges).toHaveLength(1);
  });

  it("treats an error page served with 200 as a refusal, not a missing quote", async () => {
    const kv = memoryKV();
    const block = page("<h1>We are sorry an error has occurred</h1><p>[Error 1007 ID: 18.1]</p>");
    await runRefresh(env(kv), base(), day("2026-12-08"), fakeFetch({ [A]: { body: block } }));
    const s = await state(kv);
    expect(s.sources[A]).toMatchObject({ failures: 1, reason: "refused with an error page" });
    expect(s.claims["edge:acme-max->flixo"]).toBeUndefined();
  });

  it("drops a correction once a person edits the claim in git", async () => {
    const kv = memoryKV();
    const s = emptyState();
    s.overlay["edge:acme-max->flixo"] = { base: "an older bundled quote", quote: "Flixo Standard is part of every Acme Max plan", at: "2026-12-01" };
    kv.store.set(STATE_KEY, JSON.stringify(s));
    expect(applyOverlay(base(), s).edges[0]!.quote).toBe("Every Acme Max plan includes Flixo Standard");
    await runRefresh(env(kv), base(), day("2026-12-08"), fakeFetch({ [A]: { body: pageA } }));
    expect((await state(kv)).overlay).toEqual({});
  });

  it("keeps to the daily model budget, reviewer calls included", async () => {
    const kv = memoryKV();
    // Every read finds new wording, so every page costs a proposal and a review.
    const ai = fakeAI((prompt) => ({ claims: [{ id: "edge:acme-max->flixo", verdict: "still_true", quote: /Flixo Standard comes with Acme Max, take \d/.exec(prompt)![0] }] }));
    const site = (i: number) => fakeFetch({ [A]: { body: page(`<p>Acme Max costs £10.00 a month.</p><p>Flixo Standard comes with Acme Max, take ${i}.</p>`) }, [B]: { body: pageB } });
    for (let i = 0; i < 4; i++) {
      // A person's edit in git each time means the quote is missing again.
      const c = base();
      c.edges[0]!.quote = `Every Acme Max plan includes Flixo Standard ${i}`;
      await runRefresh(env(kv, ai, { AI_DAILY_CALLS: "5", SOURCE_BATCH: "1" }), Catalogue.parse(c), day("2026-12-08"), site(i));
      await runRefresh(env(kv, ai, { AI_DAILY_CALLS: "5", SOURCE_BATCH: "1" }), Catalogue.parse(c), day("2026-12-08"), site(i));
    }
    expect(ai.runs + ai.reviews).toBeLessThanOrEqual(5);
    expect(ai.runs).toBe(2);
    expect(ai.reviews).toBe(2);
  });

  it("never publishes an invalid catalogue", async () => {
    const kv = memoryKV();
    const s = emptyState();
    s.added.push({ from: "acme-max", to: "tunely", kind: "included", sourceUrl: "http://acme.example/insecure", quote: "Acme Max includes Tunely Music", checkedAt: "2026-12-01", expiresAt: null });
    kv.store.set(STATE_KEY, JSON.stringify(s));
    expect(finalise(applyOverlay(base(), s), s, "2026-12-08")).toBeNull();
    const r = await runRefresh(env(kv), base(), day("2026-12-08"), fakeFetch({ [A]: { body: pageA } }));
    expect(r.valid).toBe(false);
    expect(kv.store.has(LIVE_KEY)).toBe(false);
  });
});

describe("model answers", () => {
  const c = base();
  const claims = claimsOf(c);
  const ask = (text: string, discover = true): Ask => ({
    url: A,
    text,
    missing: claims.filter((x) => x.key === "edge:acme-max->flixo"),
    plans: [{ id: "acme-max", name: "Acme Max", includes: ["flixo"] }],
    perks: c.perks.map((p) => ({ id: p.id, name: p.name })),
    discover,
  });
  const name = (id: string) => c.perks.find((p) => p.id === id)?.name;
  const run = (text: string, answer: object) => accept(Answer.parse(answer), ask(text), name, "2026-12-08");

  it("parses JSON from any chat reply shape", () => {
    const body = { claims: [], new_inclusions: [{ plan_id: "a", perk_id: "b", quote: "q" }] };
    expect(parseAnswer({ response: `Sure:\n\`\`\`json\n${JSON.stringify(body)}\n\`\`\`` })?.new_inclusions).toHaveLength(1);
    expect(parseAnswer({ choices: [{ message: { content: JSON.stringify(body) } }] })?.new_inclusions).toHaveLength(1);
    expect(parseAnswer({ response: "I cannot help" })).toBeNull();
  });

  it("adds a plain inclusion that names the perk", () => {
    const text = "Acme Max includes Tunely Music at no extra cost.";
    const out = run(text, { new_inclusions: [{ plan_id: "acme-max", perk_id: "tunely", quote: text }] });
    expect(out).toEqual([{ kind: "add", id: "edge:acme-max->tunely", edge: expect.objectContaining({ from: "acme-max", to: "tunely", kind: "included", sourceUrl: A }) }]);
  });

  it("leaves choices, trials and offers for a person", () => {
    const text = "With Acme Max you can choose Tunely Music or another extra, included.";
    const out = run(text, { new_inclusions: [{ plan_id: "acme-max", perk_id: "tunely", quote: text }] });
    expect(out.map((o) => o.kind)).toEqual(["suggest"]);
  });

  it("ignores inclusions it made up, unknown ids and ones we already list", () => {
    const text = "Acme Max includes Flixo Standard.";
    const out = run(text, {
      new_inclusions: [
        { plan_id: "acme-max", perk_id: "tunely", quote: "Acme Max includes Tunely Music at no extra cost." },
        { plan_id: "acme-max", perk_id: "made-up", quote: text },
        { plan_id: "other-plan", perk_id: "tunely", quote: text },
        { plan_id: "acme-max", perk_id: "flixo", quote: text },
      ],
    });
    expect(out).toEqual([]);
  });

  it("refuses an edge quote that does not name the perk", () => {
    const text = "Acme Max is our best plan for streaming fans everywhere.";
    const out = run(text, { claims: [{ id: "edge:acme-max->flixo", verdict: "still_true", quote: text }] });
    expect(out).toEqual([]);
    expect(namesPerk("our plan with Flixo inside", "Flixo")).toBe(true);
  });

  it("adds a trial with its length, and a new-customer offer with its condition", () => {
    const trial = "Acme Max comes with Tunely Music free for six months.";
    expect(run(trial, { new_inclusions: [{ plan_id: "acme-max", perk_id: "tunely", kind: "trial", quote: trial }] })).toEqual([
      { kind: "add", id: "edge:acme-max->tunely", edge: expect.objectContaining({ kind: "trial", duration: "6 months" }) },
    ]);
    // Called a trial, but the page gives no length: a person decides.
    const vague = "Acme Max comes with a free Tunely Music trial for everyone.";
    expect(run(vague, { new_inclusions: [{ plan_id: "acme-max", perk_id: "tunely", kind: "trial", quote: vague }] }).map((o) => o.kind)).toEqual(["suggest"]);

    const offer = "New customers get Tunely Music included with Acme Max.";
    expect(run(offer, { new_inclusions: [{ plan_id: "acme-max", perk_id: "tunely", kind: "new_customers", quote: offer }] })).toEqual([
      { kind: "add", id: "edge:acme-max->tunely", edge: expect.objectContaining({ kind: "conditional", condition: "newCustomer" }) },
    ]);
  });

  it("adds a choice only into a group it can be sure of", () => {
    const text = "With Acme Max, choose Tunely Music as your included extra. Or choose Flixo Standard as your included extra.";
    const pick = { plan_id: "acme-max", perk_id: "tunely", kind: "pick_one", quote: "With Acme Max, choose Tunely Music as your included extra." };
    // One option and no group to join: a person decides.
    expect(run(text, { new_inclusions: [pick] }).map((o) => o.kind)).toEqual(["suggest"]);

    // The plan already has one group: the option joins it, with the group's own number of picks.
    const grouped: Ask = { ...ask(text), plans: [{ id: "acme-max", name: "Acme Max", includes: ["flixo"], groups: [{ group: "acme-extras", picks: 2 }] }] };
    expect(accept(Answer.parse({ new_inclusions: [pick] }), grouped, name, "2026-12-08")).toEqual([
      { kind: "add", id: "edge:acme-max->tunely", edge: expect.objectContaining({ kind: "pickOne", group: "acme-extras", picks: 2 }) },
    ]);

    // Two options on a plan with no group start one together.
    const empty: Ask = { ...ask(text), plans: [{ id: "acme-max", name: "Acme Max", includes: [] }] };
    const both = accept(Answer.parse({ new_inclusions: [pick, { plan_id: "acme-max", perk_id: "flixo", kind: "pick_one", quote: "Or choose Flixo Standard as your included extra." }] }), empty, name, "2026-12-08");
    expect(both.map((o) => (o.kind === "add" ? o.edge.group : o.kind))).toEqual(["acme-max-extras", "acme-max-extras"]);
  });

  it("adds a perk it has not seen only when the quote names it", () => {
    const text = "Every Acme Max plan includes Bookly Audio at no extra cost.";
    const out = run(text, { new_inclusions: [{ plan_id: "acme-max", perk_name: "Bookly Audio", quote: text }] });
    expect(out).toEqual([
      { kind: "add", id: "edge:acme-max->bookly-audio", edge: expect.objectContaining({ to: "bookly-audio", kind: "included" }), perk: { id: "bookly-audio", name: "Bookly Audio", directPriceMonthly: null, sourceUrl: null, checkedAt: null } },
    ]);
    // A name the quote does not contain is the model's invention.
    expect(run(text, { new_inclusions: [{ plan_id: "acme-max", perk_name: "Readly Books", quote: text }] })).toEqual([]);
    // A name close to a perk we list could be the same thing: a person decides.
    const near = "Every Acme Max plan includes Flixo Premium at no extra cost.";
    expect(run(near, { new_inclusions: [{ plan_id: "acme-max", perk_name: "Flixo Premium", quote: near }] }).map((o) => o.kind)).toEqual(["suggest"]);
  });

  it("adds a plan only from a provider we list, with its price in the quote", () => {
    const text = "Acme Ultra costs £15.00 a month or £150 a year. Acme Max Plus costs £12.00 a month.";
    const known: Ask = { ...ask(text), provider: { id: "acme", planNames: ["Acme Max", "Acme Lite"] }, taken: ["acme-max", "acme-lite", "flixo", "tunely"] };
    const got = (answer: object, a: Ask = known) => accept(Answer.parse(answer), a, name, "2026-12-08");
    const ultra = { name: "Acme Ultra", price_pence: 1500, price_annual_pence: 15000, quote: "Acme Ultra costs £15.00 a month or £150 a year." };
    expect(got({ new_plans: [ultra] })).toEqual([
      { kind: "addPlan", id: "plan:acme-ultra", plan: { id: "acme-ultra", providerId: "acme", name: "Acme Ultra", priceMonthly: 1500, priceAnnual: 15000, sourceUrl: A, quote: ultra.quote, checkedAt: "2026-12-08" } },
    ]);
    // A price the quote does not state, a made-up name, and a page shared by several providers.
    expect(got({ new_plans: [{ ...ultra, price_pence: 1400 }] })).toEqual([]);
    expect(got({ new_plans: [{ ...ultra, name: "Acme Mega" }] })).toEqual([]);
    expect(got({ new_plans: [ultra] }, { ...known, provider: null })).toEqual([]);
    // "Acme Max Plus" beside "Acme Max" may be a rename: a person decides.
    expect(got({ new_plans: [{ name: "Acme Max Plus", price_pence: 1200, quote: "Acme Max Plus costs £12.00 a month." }] }).map((o) => o.kind)).toEqual(["suggest"]);
  });

  it("takes a new yearly price, and refuses a price too far from the old one", () => {
    const yearly: Ask = { ...ask(""), text: "Acme Max costs £10.00 a month or £110 a year.", missing: [{ ...claims.find((x) => x.key === "plan:acme-max")!, penceAnnual: 10000 }] };
    const out = accept(Answer.parse({ claims: [{ id: "plan:acme-max", verdict: "changed", quote: "Acme Max costs £10.00 a month or £110 a year.", price_pence: 1000, price_annual_pence: 11000 }] }), yearly, name, "2026-12-08");
    expect(out).toEqual([expect.objectContaining({ kind: "requote", penceAnnual: 11000 })]);
    expect(out[0]).not.toHaveProperty("pence");

    const wild: Ask = { ...ask(""), text: "Acme Max costs £95.00 a month.", missing: [claims.find((x) => x.key === "plan:acme-max")!] };
    expect(accept(Answer.parse({ claims: [{ id: "plan:acme-max", verdict: "changed", quote: "Acme Max costs £95.00 a month.", price_pence: 9500 }] }), wild, name, "2026-12-08").map((o) => o.kind)).toEqual(["suggest"]);
  });

  it("sends the model the passages that matter from a long page", () => {
    const filler = "Lorem ipsum dolor sit amet. ".repeat(800);
    const text = `${filler}Acme Max includes Flixo Standard. ${filler}`;
    const cut = excerpt(text, ["Flixo Standard"], 2000);
    expect(cut.length).toBeLessThanOrEqual(2100);
    expect(cut).toContain("Acme Max includes Flixo Standard");
  });
});

describe("second opinion", () => {
  const raised = page("<p>Acme Max was £12.00 a month for early birds. Now Acme Max costs £15.00 a month.</p><p>Every Acme Max plan includes Flixo Standard.</p>");
  const site = () => fakeFetch({ [A]: { body: raised }, [B]: { body: pageB } });
  const price = (kv: ReturnType<typeof memoryKV>) => live(kv).plans.find((p) => p.id === "acme-max")!.priceMonthly;
  const propose = (quote: string, pence: number) => ({ claims: [{ id: "plan:acme-max", verdict: "changed", quote, price_pence: pence }] });
  /** A reviewer that reads the standing price, whatever passage it is pointed to. */
  const reads = (pence: number) => (prompt: string) => ({ checks: checksIn(prompt).map((c) => ({ id: c.id, supported: true, price_pence: pence })) });

  it("splits what the reviewer agrees with from what it does not", () => {
    const [claim] = claimsOf(base()).filter((c) => c.key === "plan:acme-max");
    const change = { kind: "requote" as const, id: "plan:acme-max", claim: claim!, quote: "Acme Max costs £12.00 a month.", pence: 1200 };
    const verdict = (v: object) => settle([change], { checks: [{ id: "plan:acme-max", supported: true, reason: "", ...v }] });
    expect(verdict({ price_pence: 1200 }).agreed).toEqual([change]);
    expect(verdict({ price_pence: 1500 }).disputed[0]!.reason).toBe("The reviewer read 1500p a month, not 1200p.");
    expect(verdict({ price_pence: null }).disputed).toHaveLength(1);
    expect(verdict({ supported: false, reason: "That is an introductory price." }).disputed[0]!.reason).toBe("That is an introductory price.");
    // Saying nothing about a change is not agreement.
    expect(settle([change], { checks: [] }).disputed).toHaveLength(1);
  });

  it("never tells the reviewer the first model's price", async () => {
    const kv = memoryKV();
    let seen = "";
    const ai = fakeAI(() => propose("Acme Max was £12.00 a month for early birds.", 1200), undefined, (prompt) => ((seen = prompt.slice(0, prompt.indexOf("\n\nPage text:"))), reads(1500)(prompt)));
    await runRefresh(env(kv, ai), base(), day("2026-12-08"), site());
    expect(seen).toContain("Read the standard monthly price of Acme Max");
    expect(seen).not.toMatch(/1200|1000p/);
  });

  it("changes nothing when the two models read different prices", async () => {
    const kv = memoryKV();
    const ai = fakeAI(() => propose("Acme Max was £12.00 a month for early birds.", 1200), undefined, reads(1500));
    await runRefresh(env(kv, ai), base(), day("2026-12-08"), site());
    const s = await state(kv);
    expect(price(kv)).toBe(1000);
    expect(s.overlay).toEqual({});
    expect(s.sources[A]!.state).toBe("review");
    expect(s.log.filter((l) => l.change === "disputed")).toEqual([expect.objectContaining({ key: "plan:acme-max", detail: expect.stringContaining("The reviewer read 1500p a month, not 1200p.") })]);
    // One proposal, one review, one more of each after the feedback: then it stops.
    expect([ai.runs, ai.reviews]).toEqual([2, 2]);
    // The same page is not argued over again.
    await runRefresh(env(kv, ai), base(), day("2026-12-08"), site());
    expect([ai.runs, ai.reviews]).toEqual([2, 2]);
  });

  it("gives the first model the reviewer's reason and takes a corrected answer", async () => {
    const kv = memoryKV();
    const ai = fakeAI(
      (prompt) => (prompt.includes("reviewer_feedback") ? propose("Now Acme Max costs £15.00 a month.", 1500) : propose("Acme Max was £12.00 a month for early birds.", 1200)),
      undefined,
      reads(1500),
    );
    await runRefresh(env(kv, ai), base(), day("2026-12-08"), site());
    const s = await state(kv);
    expect(price(kv)).toBe(1500);
    expect(live(kv).plans.find((p) => p.id === "acme-max")!.quote).toBe("Now Acme Max costs £15.00 a month.");
    expect(s.log.some((l) => l.change === "disputed")).toBe(false);
    expect(s.sources[A]!.state).toBe("ok");
    expect([ai.runs, ai.reviews]).toEqual([2, 2]);
  });

  it("drops the argument when the first model withdraws", async () => {
    const kv = memoryKV();
    const ai = fakeAI((prompt) => (prompt.includes("reviewer_feedback") ? { claims: [] } : propose("Acme Max was £12.00 a month for early birds.", 1200)), undefined, reads(1500));
    await runRefresh(env(kv, ai), base(), day("2026-12-08"), site());
    const s = await state(kv);
    expect(price(kv)).toBe(1000);
    expect(s.log.some((l) => l.change === "disputed")).toBe(false);
  });

  it("changes nothing without a reviewer's answer, and asks again next time", async () => {
    const kv = memoryKV();
    let up = false;
    const ai = fakeAI(() => propose("Now Acme Max costs £15.00 a month.", 1500), undefined, (prompt) => (up ? reads(1500)(prompt) : "the service is busy"));
    await runRefresh(env(kv, ai), base(), day("2026-12-08"), site());
    expect(price(kv)).toBe(1000);
    expect((await state(kv)).sources[A]!.modelFingerprint ?? null).toBeNull();
    up = true;
    await runRefresh(env(kv, ai), base(), day("2026-12-08"), site());
    expect(price(kv)).toBe(1500);
  });

  it("serves a plan, a perk and a trial the two models agree on, as a valid catalogue", async () => {
    const kv = memoryKV();
    const grown = page(
      "<p>Acme Max costs £10.00 a month.</p><p>Every Acme Max plan includes Flixo Standard.</p>" +
        "<p>Acme Ultra costs £15.00 a month.</p><p>Every Acme Max plan includes Bookly Audio at no extra cost.</p><p>Acme Max comes with Tunely Music free for 3 months.</p>",
    );
    const ai = fakeAI(() => ({
      new_plans: [{ name: "Acme Ultra", price_pence: 1500, quote: "Acme Ultra costs £15.00 a month." }],
      new_inclusions: [
        { plan_id: "acme-max", perk_name: "Bookly Audio", quote: "Every Acme Max plan includes Bookly Audio at no extra cost." },
        { plan_id: "acme-max", perk_id: "tunely", kind: "trial", quote: "Acme Max comes with Tunely Music free for 3 months." },
      ],
    }));
    const pages = fakeFetch({ [A]: { body: grown }, [B]: { body: pageB } });
    await runRefresh(env(kv, ai), base(), day("2026-12-08"), pages);
    const c = live(kv);
    expect(c.plans.find((p) => p.id === "acme-ultra")).toMatchObject({ providerId: "acme", priceMonthly: 1500, sourceUrl: A, checkedAt: "2026-12-08" });
    expect(c.perks.find((p) => p.id === "bookly-audio")).toMatchObject({ name: "Bookly Audio", directPriceMonthly: null });
    expect(c.edges.find((e) => e.to === "bookly-audio")).toMatchObject({ from: "acme-max", kind: "included" });
    expect(c.edges.find((e) => e.to === "tunely")).toMatchObject({ kind: "trial", duration: "3 months" });
    expect((await state(kv)).log.filter((l) => l.change === "added")).toHaveLength(3);

    // The next read confirms the additions from the page alone, and adds nothing twice.
    await runRefresh(env(kv, ai), base(), day("2026-12-09"), pages);
    const s = await state(kv);
    expect(s.claims["plan:acme-ultra"]).toMatchObject({ confirmedAt: "2026-12-09", missingSince: null });
    expect(s.claims["edge:acme-max->bookly-audio"]).toMatchObject({ confirmedAt: "2026-12-09" });
    expect(live(kv).plans).toHaveLength(3);
    expect(live(kv).edges).toHaveLength(3);
  });

  it("forgets what it found once the sync has put it in git", async () => {
    const kv = memoryKV();
    const grown = page("<p>Acme Max costs £10.00 a month.</p><p>Every Acme Max plan includes Flixo Standard.</p><p>Acme Max includes Tunely Music at no extra cost.</p>");
    const ai = fakeAI(() => ({ new_inclusions: [{ plan_id: "acme-max", perk_id: "tunely", quote: "Acme Max includes Tunely Music at no extra cost." }] }));
    const pages = fakeFetch({ [A]: { body: grown }, [B]: { body: pageB } });
    await runRefresh(env(kv, ai), base(), day("2026-12-08"), pages);
    expect((await state(kv)).added).toHaveLength(1);
    // The sync copies the live catalogue into git; the next deploy bundles it.
    await runRefresh(env(kv, ai), live(kv), day("2026-12-09"), pages);
    expect((await state(kv)).added).toEqual([]);
    expect(live(kv).edges).toHaveLength(2);
  });

  it("adds nothing the reviewer does not find on the page", async () => {
    const kv = memoryKV();
    const text = page("<p>Acme Max costs £10.00 a month.</p><p>Every Acme Max plan includes Flixo Standard.</p><p>Acme Max includes Tunely Music at no extra cost.</p>");
    const ai = fakeAI(
      () => ({ new_inclusions: [{ plan_id: "acme-max", perk_id: "tunely", quote: "Acme Max includes Tunely Music at no extra cost." }] }),
      undefined,
      (prompt) => ({ checks: checksIn(prompt).map((c) => ({ id: c.id, supported: false, reason: "The page says this is a paid add-on." })) }),
    );
    await runRefresh(env(kv, ai), base(), day("2026-12-08"), fakeFetch({ [A]: { body: text }, [B]: { body: pageB } }));
    const s = await state(kv);
    expect(s.added).toEqual([]);
    expect(live(kv).edges).toHaveLength(1);
    expect(s.log.find((l) => l.change === "disputed")!.detail).toContain("The page says this is a paid add-on.");
  });

  it("follows a page that has moved within its site, after three reads that still prove the claims", async () => {
    const kv = memoryKV();
    const NEW = "https://www.acme.example/pricing";
    const movedFetch = (body: string) =>
      (async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === B) return new Response(pageB, { headers: { "content-type": "text/html" } });
        if (url === PDF) return new Response("", { status: 404 });
        const res = new Response(body, { headers: { "content-type": "text/html" } });
        if (url === A) Object.defineProperty(res, "url", { value: NEW });
        return res;
      }) as typeof fetch;
    for (const d of ["2026-12-01", "2026-12-02"]) await runRefresh(env(kv), base(), day(d), movedFetch(pageA));
    expect((await state(kv)).moved ?? {}).toEqual({});
    await runRefresh(env(kv), base(), day("2026-12-03"), movedFetch(pageA));
    const s = await state(kv);
    expect(s.moved).toEqual({ [A]: NEW });
    expect(s.log.some((l) => l.change === "moved")).toBe(true);
    expect(live(kv).plans.find((p) => p.id === "acme-max")!.sourceUrl).toBe(NEW);
    expect(live(kv).edges[0]!.sourceUrl).toBe(NEW);

    // A redirect to a page that no longer proves the claims is not a move.
    const kv2 = memoryKV();
    for (const d of ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]) await runRefresh(env(kv2), base(), day(d), movedFetch(page("<p>Welcome to Acme.</p>")));
    expect((await state(kv2)).moved ?? {}).toEqual({});
  });
});
