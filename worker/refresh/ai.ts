/**
 * Workers AI reads a source page when our quotes stop matching it, and
 * suggests new wording. Nothing it says is trusted: every quote it returns
 * must be on the page word for word, a new price must be in its quote, and
 * a new inclusion must name the perk and read as included, not a choice.
 */
import { z } from "zod";
import type { Edge } from "../../data/schema";
import { statesPrices, type Claim } from "./claims";
import { hasQuote, loose } from "./text";

export const DEFAULT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
/** Model calls per day. Each is a few thousand tokens, well inside the free 10,000 neurons. */
export const DEFAULT_DAILY_CALLS = 40;
const EXCERPT_CHARS = 9_000;

/** The slice of the Workers AI binding we use; a plain interface so tests can fake it. */
export interface TextModel {
  run(model: string, input: { messages: { role: string; content: string }[]; max_tokens?: number; temperature?: number }): Promise<unknown>;
}

export const Answer = z.object({
  claims: z
    .array(
      z.object({
        id: z.string(),
        verdict: z.enum(["still_true", "changed", "no_longer_true", "not_on_page"]),
        quote: z.string().default(""),
        price_pence: z.number().int().nonnegative().nullable().optional(),
        price_annual_pence: z.number().int().nonnegative().nullable().optional(),
      }),
    )
    .default([]),
  new_inclusions: z
    .array(
      z.object({
        plan_id: z.string(),
        /** A perk we know, by id; or, with perk_name, one we do not list yet. */
        perk_id: z.string().nullable().optional(),
        perk_name: z.string().nullable().optional(),
        kind: z.enum(["included", "pick_one", "trial", "new_customers"]).catch("included").default("included"),
        quote: z.string(),
      }),
    )
    .default([]),
  new_plans: z
    .array(
      z.object({
        name: z.string(),
        price_pence: z.number().int().positive(),
        price_annual_pence: z.number().int().positive().nullable().optional(),
        quote: z.string(),
      }),
    )
    .default([]),
});
export type Answer = z.infer<typeof Answer>;

/** Passages of the page most likely to hold the claims, in page order. */
export function excerpt(text: string, keywords: string[], limit = EXCERPT_CHARS): string {
  if (text.length <= limit) return text;
  const words = [...new Set(keywords.flatMap((k) => loose(k).split(" ")).filter((w) => w.length > 3 || w.startsWith("£")))];
  const chunks = text.match(/[^.!?]{1,400}[.!?]?/g) ?? [text];
  const scored = chunks.map((chunk, i) => {
    const l = ` ${loose(chunk)} `;
    let score = 0;
    for (const w of words) if (l.includes(` ${w}`)) score++;
    if (l.includes("£")) score++;
    return { i, chunk, score };
  });
  const picked: { i: number; chunk: string }[] = [];
  let size = 0;
  for (const s of [...scored].sort((a, b) => b.score - a.score)) {
    if (s.score === 0 || size + s.chunk.length > limit) continue;
    picked.push(s);
    size += s.chunk.length;
  }
  return picked
    .sort((a, b) => a.i - b.i)
    .map((p) => p.chunk.trim())
    .join(" … ");
}

export type Ask = {
  url: string;
  text: string;
  /** Claims whose quote is no longer on the page. */
  missing: Claim[];
  /** Plans this page is the source for, the perks they already include, and their "pick one" groups. */
  plans: { id: string; name: string; includes: string[]; groups?: { group: string; picks: number }[] }[];
  /** The one provider every plan on this page belongs to; new plans are only taken for it. */
  provider?: { id: string; planNames: string[] } | null;
  /** Every id in the catalogue, so a new plan or perk never reuses one. */
  taken?: string[];
  /** What a second model said was wrong with the last answer, for one more try. */
  feedback?: { id: string; quote: string; reason: string }[];
  /** Perks the catalogue knows; new inclusions must be one of these. */
  perks: { id: string; name: string }[];
  discover: boolean;
};

export function buildMessages(ask: Ask) {
  const keywords = [
    ...ask.missing.flatMap((c) => [c.label, c.quote ?? ""]),
    ...ask.plans.map((p) => p.name),
    ...(ask.discover ? ask.perks.map((p) => p.name) : []),
    ...(ask.feedback ?? []).map((f) => f.quote),
  ];
  const system = [
    "You check what UK subscription providers say on their own web pages.",
    "Answer only from the page text you are given. Never use outside knowledge.",
    "Every quote must be copied exactly, word for word, from the page text: one passage, no joining, no paraphrase.",
    "If the page does not clearly say it, use verdict not_on_page and an empty quote.",
    "Reply with one JSON object and nothing else.",
  ].join(" ");
  const task = {
    page: ask.url,
    claims_to_check: ask.missing.map((c) => ({
      id: c.key,
      claim: c.label,
      old_quote: c.quote,
      price_pence: c.pence,
    })),
    instructions_for_claims:
      'For each claim return {"id", "verdict", "quote", "price_pence", "price_annual_pence"}. verdict is still_true (same meaning, new wording), changed (the price changed: give the new monthly price in pence, and the new yearly price in pence if the page states one), no_longer_true, or not_on_page. quote is the exact passage that shows it, and must contain every price you give.',
    ...(ask.discover
      ? {
          plans_on_this_page: ask.plans,
          known_perks: ask.perks,
          instructions_for_new_inclusions:
            'List what this page says comes with one of plans_on_this_page and is not in its includes list. Return {"plan_id", "perk_id", "perk_name", "kind", "quote"}. Use perk_id from known_perks when it is one of them; otherwise leave perk_id null and give perk_name exactly as the page writes it. kind is included (at no extra cost, for as long as you have the plan), pick_one (you choose it from a set of extras), trial (free for a limited time, then paid: the quote must say how long), or new_customers (only for people new to the perk). Skip anything that costs extra or is only a discount.',
          ...(ask.provider
            ? {
                known_plan_names: ask.provider.planNames,
                instructions_for_new_plans:
                  'List plans sold on this page that are not in known_plan_names, each with its standard monthly price in pence and one quote that contains both the plan name and that price. Return {"name", "price_pence", "price_annual_pence", "quote"}. Skip plans with no stated price.',
              }
            : {}),
        }
      : {}),
    ...(ask.feedback?.length
      ? {
          reviewer_feedback: ask.feedback,
          instructions_for_feedback:
            "A second reviewer read the same page and rejected these answers of yours for the reasons given. Look again. Return a corrected entry for each one the page does support, with a better quote or the right price, and leave out any it does not.",
        }
      : {}),
    reply_shape: { claims: [], new_inclusions: [], new_plans: [] },
  };
  return [
    { role: "system", content: system },
    { role: "user", content: `${JSON.stringify(task)}\n\nPage text:\n${excerpt(ask.text, keywords)}` },
  ];
}

/** Pull the JSON object out of a chat reply, whatever wrapper the model put round it. */
export function parseAnswer(raw: unknown): Answer | null {
  let content: unknown = raw;
  if (raw && typeof raw === "object") {
    const r = raw as { response?: unknown; choices?: { message?: { content?: unknown } }[] };
    content = r.choices?.[0]?.message?.content ?? r.response ?? raw;
  }
  let value: unknown = content;
  if (typeof content === "string") {
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    try {
      value = JSON.parse(content.slice(start, end + 1));
    } catch {
      return null;
    }
  }
  const parsed = Answer.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export async function askModel(ai: TextModel, model: string, ask: Ask): Promise<Answer | null> {
  try {
    const raw = await ai.run(model, { messages: buildMessages(ask), max_tokens: 1200, temperature: 0 });
    return parseAnswer(raw);
  } catch {
    return null;
  }
}

const NAME_STOP = new Set(["plus", "standard", "premium", "with", "ads", "adverts", "basic", "membership", "monthly", "plan", "pass", "ultimate", "cover"]);

/** Does a quote name this perk? Its full name, or one distinctive word of it. */
export function namesPerk(quote: string, perkName: string): boolean {
  const q = ` ${loose(quote)} `;
  const name = loose(perkName);
  if (q.includes(` ${name} `)) return true;
  return name.split(" ").some((w) => w.length >= 4 && !NAME_STOP.has(w) && q.includes(` ${w} `));
}

/** Words that make an inclusion a choice, a trial or conditional. */
const NOT_PLAIN = /\b(choose|choice|pick|select|trial|free for|months? free|new customers?|selected|up to|offer|eligible|if you|when you|or)\b/;
const INCLUDED = /\b(includ\w*|comes with|at no extra cost|on us|no extra charge)\b/;
const CHOICE = /\b(choose|choice|pick|select)\b/;
const FREE = /\b(free|on us|no extra cost|at no cost|includ\w*|complimentary)\b/;
const NEW_ONLY = /\bnew (customers?|subscribers?|members?|users?)\b/;
const DURATION = /\b(\d{1,2}|one|two|three|four|six|twelve)[ -]?(day|week|month|year)s?\b/;
const NUMBER: Record<string, string> = { one: "1", two: "2", three: "3", four: "4", six: "6", twelve: "12" };

/** "6 months" from "free for six months", or null when the quote gives no length. */
export function durationIn(quote: string): string | null {
  const m = DURATION.exec(loose(quote));
  if (!m) return null;
  const n = NUMBER[m[1]!] ?? m[1]!;
  return `${n} ${m[2]}${n === "1" ? "" : "s"}`;
}

/** A lowercase id from a name: "Acme Max+" -> "acme-max-plus". */
export function slug(name: string): string {
  return loose(name.replace(/\+/g, " plus "))
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Is `name` the same thing as one we already list, under a slightly different name? */
function resembles(name: string, known: string[], brandShared = false): boolean {
  const n = loose(name);
  return known.some((k) => {
    const l = loose(k);
    if (l === n || ` ${l} `.includes(` ${n} `) || ` ${n} `.includes(` ${l} `)) return true;
    // A provider's plans all share its name ("Acme Max", "Acme Ultra"), so for
    // plans only one name sitting inside the other counts.
    return !brandShared && (namesPerk(name, k) || namesPerk(k, name));
  });
}

/** A changed price further than this from the old one is more likely a misreading than a rise. */
const MAX_PRICE_RATIO = 3;
const sane = (old: number | null, next: number) => old == null || old === 0 || (next / old <= MAX_PRICE_RATIO && old / next <= MAX_PRICE_RATIO);

export type Accepted =
  | { kind: "requote"; id: string; claim: Claim; quote: string; pence?: number | null; penceAnnual?: number | null }
  | { kind: "add"; id: string; edge: Edge; perk?: Perk }
  | { kind: "addPlan"; id: string; plan: PlanInput }
  | { kind: "suggest"; detail: string }
  | { kind: "gone"; claim: Claim; detail: string };

type PlanInput = { id: string; providerId: string; name: string; priceMonthly: number; priceAnnual: number | null; sourceUrl: string; quote: string; checkedAt: string };
type Perk = { id: string; name: string; directPriceMonthly: null; sourceUrl: null; checkedAt: null };

/**
 * Keep only what the page itself proves. Everything that comes out of here
 * as a change still has to be agreed by the second model (verify.ts).
 */
export function accept(answer: Answer, ask: Ask, perkName: (id: string) => string | undefined, today: string): Accepted[] {
  const text = loose(ask.text);
  const out: Accepted[] = [];
  const byKey = new Map(ask.missing.map((c) => [c.key, c]));
  const verbatim = (quote: string) => quote.length >= 20 && !/…|\.\.\./.test(quote) && hasQuote(text, quote);

  for (const a of answer.claims) {
    const claim = byKey.get(a.id);
    if (!claim) continue;
    byKey.delete(a.id); // one answer per claim
    if (a.verdict === "no_longer_true" || a.verdict === "not_on_page") {
      out.push({ kind: "gone", claim, detail: `model: ${a.verdict.replace(/_/g, " ")}` });
      continue;
    }
    const quote = a.quote.trim();
    if (!verbatim(quote)) continue;
    if (claim.kind === "edge") {
      // A condition claim's key ends "#condition"; it still names the same perk.
      const perk = perkName(claim.key.split("->")[1]!.replace(/#.*$/, ""));
      if (!perk || !namesPerk(quote, perk)) continue;
      out.push({ kind: "requote", id: claim.key, claim, quote });
      continue;
    }
    // Plan and perk claims carry a price; the quote must state every figure we will show.
    const changed = a.verdict === "changed";
    const pence = changed && a.price_pence != null ? a.price_pence : claim.pence;
    const penceAnnual = changed && a.price_annual_pence != null ? a.price_annual_pence : claim.penceAnnual;
    if (!statesPrices(quote, pence, penceAnnual)) continue;
    if (pence != null && !sane(claim.pence, pence)) {
      out.push({ kind: "suggest", detail: `${claim.label}: the page may now say ${pence}p, too far from the old price to take unchecked: "${quote.slice(0, 140)}"` });
      continue;
    }
    out.push({
      kind: "requote",
      id: claim.key,
      claim,
      quote,
      ...(pence !== claim.pence ? { pence } : {}),
      ...(penceAnnual !== claim.penceAnnual && penceAnnual != null ? { penceAnnual } : {}),
    });
  }

  if (!ask.discover) return out;
  const plans = new Map(ask.plans.map((p) => [p.id, p]));
  const taken = new Set(ask.taken ?? []);
  const knownPerks = ask.perks.map((p) => p.name);
  const seen = new Set<string>();
  const choices = new Map<string, Extract<Accepted, { kind: "add" }>[]>();

  for (const n of answer.new_inclusions) {
    const plan = plans.get(n.plan_id);
    const quote = n.quote.trim();
    if (!plan || !verbatim(quote)) continue;
    const lq = loose(quote);

    // The perk: one we know, or a new one named in the quote itself.
    let perkId = n.perk_id && perkName(n.perk_id) ? n.perk_id : null;
    let name = perkId ? perkName(perkId)! : (n.perk_name ?? "").trim();
    let perk: Perk | undefined;
    if (!perkId) {
      const id = slug(name);
      const words = loose(name).split(" ").length;
      const plausible = name.length >= 3 && name.length <= 40 && words <= 5 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && ` ${lq} `.includes(` ${loose(name)} `);
      if (!plausible) continue;
      // Close to something we list ("Flixo Premium" beside "Flixo"): a person decides which it is.
      if (taken.has(id) || resembles(name, [...knownPerks, ...ask.plans.map((p) => p.name)])) {
        out.push({ kind: "suggest", detail: `${plan.name} may include ${name}: "${quote.slice(0, 160)}"` });
        continue;
      }
      perkId = id;
      perk = { id, name, directPriceMonthly: null, sourceUrl: null, checkedAt: null };
    }
    const id = `edge:${n.plan_id}->${perkId}`;
    if (plan.includes.includes(perkId) || seen.has(id)) continue;
    seen.add(id);
    if (!namesPerk(quote, name)) continue;

    const base = { from: n.plan_id, to: perkId, sourceUrl: ask.url, quote, checkedAt: today, expiresAt: null };
    const add = (edge: Edge) => ({ kind: "add" as const, id, edge, ...(perk ? { perk } : {}) });
    const suggest = () => out.push({ kind: "suggest", detail: `${plan.name} may include ${name}: "${quote.slice(0, 160)}"` });

    if (n.kind === "included") {
      if (INCLUDED.test(lq) && !NOT_PLAIN.test(lq)) out.push(add({ ...base, kind: "included" }));
      else suggest();
    } else if (n.kind === "trial") {
      const duration = durationIn(quote);
      if (duration && FREE.test(lq)) out.push(add({ ...base, kind: "trial", duration, note: "It becomes a paid subscription afterwards." }));
      else suggest();
    } else if (n.kind === "new_customers") {
      if (NEW_ONLY.test(lq) && FREE.test(lq)) out.push(add({ ...base, kind: "conditional", condition: "newCustomer" }));
      else suggest();
    } else {
      // A choice joins the plan's one existing group, or starts a group with at least one other option.
      const groups = plan.groups ?? [];
      if (!CHOICE.test(lq) || groups.length > 1) suggest();
      else if (groups.length === 1) out.push(add({ ...base, kind: "pickOne", group: groups[0]!.group, ...(groups[0]!.picks > 1 ? { picks: groups[0]!.picks } : {}) }));
      else {
        const list = choices.get(n.plan_id) ?? [];
        list.push(add({ ...base, kind: "pickOne", group: `${n.plan_id}-extras`.slice(0, 60) }));
        choices.set(n.plan_id, list);
      }
    }
  }
  for (const [planId, list] of choices) {
    if (list.length >= 2) out.push(...list);
    else out.push({ kind: "suggest", detail: `${plans.get(planId)!.name} may let you pick ${perkName(list[0]!.edge.to) ?? list[0]!.perk?.name}: "${list[0]!.edge.quote.slice(0, 160)}"` });
  }

  // New plans from a provider we already list, on a page that is already a source.
  if (ask.provider) {
    for (const n of answer.new_plans) {
      const name = n.name.trim();
      const quote = n.quote.trim();
      const id = slug(name).startsWith(ask.provider.id) ? slug(name) : slug(`${ask.provider.id} ${name}`);
      if (name.length < 3 || name.length > 60 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || taken.has(id) || seen.has(id)) continue;
      if (!verbatim(quote) || !` ${loose(quote)} `.includes(` ${loose(name)} `)) continue;
      const annual = n.price_annual_pence ?? null;
      if (n.price_pence < 100 || n.price_pence > 30_000 || !statesPrices(quote, n.price_pence, annual)) continue;
      seen.add(id);
      if (resembles(name, ask.provider.planNames, true)) {
        out.push({ kind: "suggest", detail: `Possible new plan ${name} at ${n.price_pence}p: "${quote.slice(0, 160)}"` });
        continue;
      }
      out.push({
        kind: "addPlan",
        id: `plan:${id}`,
        plan: { id, providerId: ask.provider.id, name, priceMonthly: n.price_pence, priceAnnual: annual, sourceUrl: ask.url, quote, checkedAt: today },
      });
    }
  }
  return out;
}
