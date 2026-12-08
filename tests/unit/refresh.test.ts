import { describe, expect, it } from "vitest";
import { Catalogue, type CatalogueInput } from "../../data/schema";
import { accept, excerpt, namesPerk, parseAnswer, type Answer, type Ask } from "../../worker/refresh/ai";
import { claimsOf, judge } from "../../worker/refresh/claims";
import { applyOverlay, finalise } from "../../worker/refresh/live";
import { MAX_FAILURES, runRefresh, type RefreshEnv } from "../../worker/refresh/run";
import { emptyState, LIVE_KEY, STATE_KEY, type RefreshState } from "../../worker/refresh/state";
import { hasQuote, htmlToText, loose, quoteStatesPrice } from "../../worker/refresh/text";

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

function fakeAI(answer: (prompt: string) => unknown, markdown = "Lite plan | £5 per month") {
  const ai = {
    runs: 0,
    async run(_model: string, input: { messages: { content: string }[] }) {
      ai.runs++;
      return answer(input.messages.map((m) => m.content).join("\n"));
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

  it("keeps to the daily model budget", async () => {
    const kv = memoryKV();
    const ai = fakeAI(() => ({}));
    const broken = page("<p>Nothing here now.</p>");
    for (let i = 0; i < 4; i++) {
      await runRefresh(env(kv, ai, { AI_DAILY_CALLS: "2", SOURCE_BATCH: "1" }), base(), day("2026-12-08"), fakeFetch({ [A]: { body: `${broken}${i}` }, [B]: { body: `${broken}${i}` }, [PDF]: { type: "application/pdf" } }));
    }
    expect(ai.runs).toBe(2);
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
  const run = (text: string, answer: Partial<Answer>) =>
    accept({ claims: [], new_inclusions: [], ...answer }, ask(text), name, "2026-12-08");

  it("parses JSON from any chat reply shape", () => {
    const body = { claims: [], new_inclusions: [{ plan_id: "a", perk_id: "b", quote: "q" }] };
    expect(parseAnswer({ response: `Sure:\n\`\`\`json\n${JSON.stringify(body)}\n\`\`\`` })?.new_inclusions).toHaveLength(1);
    expect(parseAnswer({ choices: [{ message: { content: JSON.stringify(body) } }] })?.new_inclusions).toHaveLength(1);
    expect(parseAnswer({ response: "I cannot help" })).toBeNull();
  });

  it("adds a plain inclusion that names the perk", () => {
    const text = "Acme Max includes Tunely Music at no extra cost.";
    const out = run(text, { new_inclusions: [{ plan_id: "acme-max", perk_id: "tunely", quote: text }] });
    expect(out).toEqual([{ kind: "add", edge: expect.objectContaining({ from: "acme-max", to: "tunely", kind: "included", sourceUrl: A }) }]);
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

  it("sends the model the passages that matter from a long page", () => {
    const filler = "Lorem ipsum dolor sit amet. ".repeat(800);
    const text = `${filler}Acme Max includes Flixo Standard. ${filler}`;
    const cut = excerpt(text, ["Flixo Standard"], 2000);
    expect(cut.length).toBeLessThanOrEqual(2100);
    expect(cut).toContain("Acme Max includes Flixo Standard");
  });
});
