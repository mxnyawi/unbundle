/**
 * The second opinion. A different model reads the same page and is asked,
 * for every change the first model proposed, whether the page really says
 * it, and what price it reads there. It is never told the first model's
 * number, so a price only goes live when two models read the same figure
 * off the page independently and the quote states it too.
 *
 * Nothing is applied on one model's word. A change the reviewer rejects goes
 * back to the first model once, with the reviewer's reason; what is still
 * rejected after that is logged as disputed and left alone.
 */
import { z } from "zod";
import { excerpt, type Accepted, type TextModel } from "./ai";

/** A different family from the main model, so the two do not share blind spots. */
export const DEFAULT_VERIFY_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

export type Change = Extract<Accepted, { kind: "requote" | "add" | "addPlan" }>;

export const isChange = (a: Accepted): a is Change => a.kind === "requote" || a.kind === "add" || a.kind === "addPlan";

type Check = {
  id: string;
  /** What the page has to say for the change to stand. */
  statement: string;
  /** The passage the first model pointed to. */
  quote: string;
  /** Ask the reviewer to read the prices itself. */
  price: boolean;
};

export const Review = z.object({
  checks: z
    .array(
      z.object({
        id: z.string(),
        supported: z.boolean(),
        price_pence: z.number().int().nonnegative().nullable().optional(),
        price_annual_pence: z.number().int().nonnegative().nullable().optional(),
        reason: z.string().default(""),
      }),
    )
    .default([]),
});
export type Review = z.infer<typeof Review>;

const EDGE_WORDS: Record<string, (plan: string, perk: string, extra: string) => string> = {
  included: (plan, perk) => `${plan} includes ${perk} at no extra cost for as long as you have the plan. It is not a paid add-on, a discount, a choice or a time-limited trial.`,
  pickOne: (plan, perk) => `${plan} lets you choose ${perk} as one of a set of extras included in the plan.`,
  trial: (plan, perk, extra) => `${plan} gives ${perk} free for a limited time (${extra}), after which it is paid for.`,
  conditional: (plan, perk) => `${plan} gives ${perk} at no extra cost, but only to people who are new to ${perk}.`,
};

export function checksFor(changes: Change[], name: (id: string) => string): Check[] {
  return changes.map((c) => {
    if (c.kind === "addPlan") {
      return { id: c.id, statement: `"${c.plan.name}" is a plan sold on this page. Read its standard monthly price, and its yearly price if one is stated.`, quote: c.plan.quote, price: true };
    }
    if (c.kind === "add") {
      const perk = c.perk?.name ?? name(c.edge.to);
      return { id: c.id, statement: EDGE_WORDS[c.edge.kind]!(name(c.edge.from), perk, c.edge.duration ?? ""), quote: c.edge.quote, price: false };
    }
    if (c.claim.kind === "edge") return { id: c.id, statement: `${c.claim.label}.`, quote: c.quote, price: false };
    // "Acme Max costs 1000p a month": keep the name, drop our figure.
    const what = c.claim.label.replace(/ costs .*$/, "");
    return { id: c.id, statement: `Read the standard monthly price of ${what} on this page, and its yearly price if one is stated.`, quote: c.quote, price: true };
  });
}

export function buildReviewMessages(url: string, text: string, checks: Check[]) {
  const system = [
    "You are a careful reviewer of claims about UK subscription plans.",
    "Judge each claim only from the page text you are given. Never use outside knowledge, and do not give the benefit of the doubt.",
    "supported is true only if the page text clearly says what the statement says. A passage that merely mentions the same names is not support.",
    "For a price, read the figure from the page yourself, in pence: the standard recurring price, not an introductory or promotional one. Use null when the page does not state it.",
    "Reply with one JSON object and nothing else.",
  ].join(" ");
  const task = {
    page: url,
    checks: checks.map((c) => ({ id: c.id, statement: c.statement, passage_pointed_to: c.quote, read_prices: c.price })),
    instructions:
      'For each check return {"id", "supported", "price_pence", "price_annual_pence", "reason"}. reason is one short sentence, and is required when supported is false. price_pence and price_annual_pence are only for checks with read_prices true.',
    reply_shape: { checks: [] },
  };
  return [
    { role: "system", content: system },
    { role: "user", content: `${JSON.stringify(task)}\n\nPage text:\n${excerpt(text, checks.flatMap((c) => [c.quote, c.statement]))}` },
  ];
}

export function parseReview(raw: unknown): Review | null {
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
  const parsed = Review.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export async function askReviewer(ai: TextModel, model: string, url: string, text: string, checks: Check[]): Promise<Review | null> {
  try {
    return parseReview(await ai.run(model, { messages: buildReviewMessages(url, text, checks), max_tokens: 900, temperature: 0 }));
  } catch {
    return null;
  }
}

/** The prices a change would put on the site, or null when it sets none. */
function pricesOf(c: Change): { pence: number | null; annual: number | null } | null {
  if (c.kind === "addPlan") return { pence: c.plan.priceMonthly, annual: c.plan.priceAnnual };
  if (c.kind === "requote" && c.claim.kind !== "edge") {
    return { pence: c.pence !== undefined ? c.pence : c.claim.pence, annual: c.penceAnnual !== undefined ? c.penceAnnual : (c.claim.penceAnnual ?? null) };
  }
  return null;
}

/**
 * Split changes into those the reviewer agrees with and those it does not.
 * No answer for a change counts against it, and so does any price the
 * reviewer read differently.
 */
export function settle(changes: Change[], review: Review): { agreed: Change[]; disputed: { change: Change; reason: string }[] } {
  const byId = new Map(review.checks.map((c) => [c.id, c]));
  const agreed: Change[] = [];
  const disputed: { change: Change; reason: string }[] = [];
  for (const change of changes) {
    const v = byId.get(change.id);
    if (!v) {
      disputed.push({ change, reason: "The reviewer gave no answer." });
      continue;
    }
    if (!v.supported) {
      disputed.push({ change, reason: v.reason || "The reviewer did not find it on the page." });
      continue;
    }
    const prices = pricesOf(change);
    if (prices) {
      if (prices.pence != null && v.price_pence !== prices.pence) {
        disputed.push({ change, reason: `The reviewer read ${v.price_pence == null ? "no monthly price" : `${v.price_pence}p a month`}, not ${prices.pence}p.` });
        continue;
      }
      if (prices.annual != null && v.price_annual_pence !== prices.annual) {
        disputed.push({ change, reason: `The reviewer read ${v.price_annual_pence == null ? "no yearly price" : `${v.price_annual_pence}p a year`}, not ${prices.annual}p.` });
        continue;
      }
    }
    agreed.push(change);
  }
  return { agreed, disputed };
}

/** The passage a change rests on, for the log and for feedback. */
export function quoteOf(c: Change): string {
  return c.kind === "addPlan" ? c.plan.quote : c.kind === "add" ? c.edge.quote : c.quote;
}
