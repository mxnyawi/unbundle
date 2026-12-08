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
      }),
    )
    .default([]),
  new_inclusions: z
    .array(z.object({ plan_id: z.string(), perk_id: z.string(), quote: z.string() }))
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
  /** Plans this page is the source for, and the perks they already include. */
  plans: { id: string; name: string; includes: string[] }[];
  /** Perks the catalogue knows; new inclusions must be one of these. */
  perks: { id: string; name: string }[];
  discover: boolean;
};

export function buildMessages(ask: Ask) {
  const keywords = [
    ...ask.missing.flatMap((c) => [c.label, c.quote ?? ""]),
    ...ask.plans.map((p) => p.name),
    ...(ask.discover ? ask.perks.map((p) => p.name) : []),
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
      'For each claim return {"id", "verdict", "quote", "price_pence"}. verdict is still_true (same meaning, new wording), changed (the price changed: give the new monthly price in pence), no_longer_true, or not_on_page. quote is the exact passage that shows it.',
    ...(ask.discover
      ? {
          plans_on_this_page: ask.plans,
          known_perks: ask.perks,
          instructions_for_new_inclusions:
            'List perks from known_perks that this page says are included with one of plans_on_this_page at no extra cost, and that are not in its includes list. Skip anything that is a choice, a free trial, for new customers only, or costs extra. Return {"plan_id", "perk_id", "quote"}.',
        }
      : {}),
    reply_shape: { claims: [], new_inclusions: [] },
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

/** Words that make an inclusion a choice, a trial or conditional. Those stay with a person. */
const NOT_PLAIN = /\b(choose|choice|pick|select|trial|free for|months? free|new customers?|selected|up to|offer|eligible|if you|when you|or)\b/;
const INCLUDED = /\b(includ\w*|comes with|at no extra cost|on us|no extra charge)\b/;

export type Accepted =
  | { kind: "requote"; claim: Claim; quote: string; pence?: number | null }
  | { kind: "add"; edge: Edge }
  | { kind: "suggest"; detail: string }
  | { kind: "gone"; claim: Claim; detail: string };

/** Keep only what the page itself proves. */
export function accept(answer: Answer, ask: Ask, perkName: (id: string) => string | undefined, today: string): Accepted[] {
  const text = loose(ask.text);
  const out: Accepted[] = [];
  const byKey = new Map(ask.missing.map((c) => [c.key, c]));

  for (const a of answer.claims) {
    const claim = byKey.get(a.id);
    if (!claim) continue;
    byKey.delete(a.id); // one answer per claim
    if (a.verdict === "no_longer_true" || a.verdict === "not_on_page") {
      out.push({ kind: "gone", claim, detail: `model: ${a.verdict.replace(/_/g, " ")}` });
      continue;
    }
    const quote = a.quote.trim();
    if (quote.length < 20 || /…|\.\.\./.test(quote) || !hasQuote(text, quote)) continue;
    if (claim.kind === "edge") {
      // A condition claim's key ends "#condition"; it still names the same perk.
      const perk = perkName(claim.key.split("->")[1]!.replace(/#.*$/, ""));
      if (!perk || !namesPerk(quote, perk)) continue;
      out.push({ kind: "requote", claim, quote });
      continue;
    }
    // Plan and perk claims carry a price; the quote must state the one we will show.
    const pence = a.verdict === "changed" && a.price_pence != null ? a.price_pence : claim.pence;
    // A plan billed yearly too keeps its yearly price, so the new quote must state both.
    if (!statesPrices(quote, pence, claim.penceAnnual)) continue;
    out.push(pence === claim.pence ? { kind: "requote", claim, quote } : { kind: "requote", claim, quote, pence });
  }

  if (ask.discover) {
    const plans = new Map(ask.plans.map((p) => [p.id, p]));
    const seen = new Set<string>();
    for (const n of answer.new_inclusions) {
      const plan = plans.get(n.plan_id);
      const perk = perkName(n.perk_id);
      const quote = n.quote.trim();
      const id = `${n.plan_id}->${n.perk_id}`;
      if (!plan || !perk || plan.includes.includes(n.perk_id) || seen.has(id)) continue;
      seen.add(id);
      const onPage = quote.length >= 20 && !/…|\.\.\./.test(quote) && hasQuote(text, quote);
      const lq = loose(quote);
      if (onPage && namesPerk(quote, perk) && INCLUDED.test(lq) && !NOT_PLAIN.test(lq)) {
        out.push({
          kind: "add",
          edge: { from: n.plan_id, to: n.perk_id, kind: "included", sourceUrl: ask.url, quote, checkedAt: today, expiresAt: null },
        });
      } else if (onPage) {
        out.push({ kind: "suggest", detail: `${plan.name} may include ${perk}: "${quote.slice(0, 160)}"` });
      }
    }
  }
  return out;
}
