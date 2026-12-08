import { z } from "zod";

/**
 * The catalogue is a directed graph: plans (things you pay for) point at
 * perks (things you receive) and at other plans (a membership that arrives
 * free through another plan, e.g. a bank account that includes Uber One).
 *
 * Every claim carries the page that proves it, the exact sentence quoted from
 * that page, and the date a person last checked it. No source, no edge.
 */

const id = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "ids are lowercase words joined by hyphens");

/** Whole pence. null means "not sold separately" or "no public price". */
const pence = z.number().int().nonnegative().nullable();

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "dates are YYYY-MM-DD");

const url = z.url({ protocol: /^https$/ });

export const ProviderKind = z.enum([
  "bank",
  "mobile",
  "broadband",
  "tv",
  "delivery",
  "retail",
  "membership",
  "streaming",
]);

export const Provider = z.object({
  id,
  name: z.string().min(1),
  kind: ProviderKind,
});

export const Plan = z.object({
  id,
  providerId: id,
  name: z.string().min(1),
  /** Monthly price in pence when billed monthly. */
  priceMonthly: pence,
  /** Annual price in pence when billed yearly, if offered. */
  priceAnnual: pence.optional().default(null),
  cancelUrl: url.nullable().optional().default(null),
  sourceUrl: url,
  /** Exact words on sourceUrl that state the price. */
  quote: z.string().min(1).optional(),
  checkedAt: isoDate,
  /** Show this plan on the graph before anyone searches for it. */
  featured: z.boolean().optional().default(false),
  /** Short qualifier shown under the name, e.g. "18–24 only". */
  note: z.string().max(60).optional(),
});

export const Perk = z.object({
  id,
  name: z.string().min(1),
  /** What a person pays when they buy this on its own, in pence per month. */
  directPriceMonthly: pence,
  /** Which tier that price is for, e.g. "Disney+ Standard with Ads, monthly". */
  directPlanName: z.string().nullable().optional().default(null),
  cancelUrl: url.nullable().optional().default(null),
  sourceUrl: url.nullable(),
  quote: z.string().min(1).optional(),
  checkedAt: isoDate.nullable(),
});

export const Condition = z.enum([
  /** The parent plan must be paid for directly, not received through another plan. */
  "paidDirect",
  /** The parent plan must be paid for directly and billed yearly. */
  "annualBilling",
  /**
   * Only people new to the perk qualify (or with no active plan for it). Shown,
   * but counted only when the person says it would be new to them.
   */
  "newCustomer",
  /** Only people aged 18 to 24 qualify. */
  "age18to24",
]);

export const EdgeKind = z.enum(["included", "pickOne", "conditional", "trial"]);

export const Edge = z
  .object({
    from: id,
    to: id,
    kind: EdgeKind,
    /** pickOne only: options that share a group are mutually exclusive. */
    group: id.optional(),
    /** pickOne only: how many of the group you may pick (default 1). */
    picks: z.number().int().positive().optional(),
    /** conditional only. A list means every condition must hold. */
    condition: z.union([Condition, z.array(Condition).min(2)]).optional(),
    /** Exact words on sourceUrl that state a condition the main quote does not. */
    conditionQuote: z.string().min(8).optional(),
    /** trial only, e.g. "6 months". */
    duration: z.string().optional(),
    /** Which tier is included when it differs from the perk's name, e.g. "Standard with Ads". */
    tier: z.string().max(60).optional(),
    /** Short human note shown in the perk sheet. */
    note: z.string().max(140).optional(),
    sourceUrl: url,
    /** Exact words on sourceUrl that state this inclusion. */
    quote: z.string().min(8),
    checkedAt: isoDate,
    /** Promotions with an end date disappear after it. */
    expiresAt: isoDate.nullable().optional().default(null),
  })
  .superRefine((e, ctx) => {
    if (e.kind === "pickOne" && !e.group) {
      ctx.addIssue({ code: "custom", message: `pickOne edge ${e.from}->${e.to} needs a group` });
    }
    if (e.kind === "conditional" && !e.condition) {
      ctx.addIssue({ code: "custom", message: `conditional edge ${e.from}->${e.to} needs a condition` });
    }
    if (e.kind === "trial" && !e.duration) {
      ctx.addIssue({ code: "custom", message: `trial edge ${e.from}->${e.to} needs a duration` });
    }
    if (e.conditionQuote && e.kind !== "conditional") {
      ctx.addIssue({ code: "custom", message: `only conditional edges take a conditionQuote (${e.from}->${e.to})` });
    }
    if (e.kind !== "pickOne" && e.group) {
      ctx.addIssue({ code: "custom", message: `only pickOne edges take a group (${e.from}->${e.to})` });
    }
  });

export const Catalogue = z
  .object({
    version: z.literal(1),
    updatedAt: isoDate,
    providers: z.array(Provider),
    plans: z.array(Plan),
    perks: z.array(Perk),
    edges: z.array(Edge),
  })
  .superRefine((c, ctx) => {
    const providerIds = new Set<string>();
    for (const p of c.providers) {
      if (providerIds.has(p.id)) ctx.addIssue({ code: "custom", message: `duplicate provider ${p.id}` });
      providerIds.add(p.id);
    }
    const nodeIds = new Set<string>();
    for (const p of c.plans) {
      if (nodeIds.has(p.id)) ctx.addIssue({ code: "custom", message: `duplicate id ${p.id}` });
      nodeIds.add(p.id);
      if (!providerIds.has(p.providerId)) {
        ctx.addIssue({ code: "custom", message: `plan ${p.id} has unknown provider ${p.providerId}` });
      }
    }
    for (const p of c.perks) {
      if (nodeIds.has(p.id)) ctx.addIssue({ code: "custom", message: `duplicate id ${p.id}` });
      nodeIds.add(p.id);
    }
    const planIds = new Set(c.plans.map((p) => p.id));
    const seen = new Set<string>();
    for (const e of c.edges) {
      if (!planIds.has(e.from)) {
        ctx.addIssue({ code: "custom", message: `edge from ${e.from}: not a plan` });
      }
      if (!nodeIds.has(e.to)) {
        ctx.addIssue({ code: "custom", message: `edge to ${e.to}: unknown id` });
      }
      if (e.from === e.to) ctx.addIssue({ code: "custom", message: `edge ${e.from} points at itself` });
      const key = `${e.from}->${e.to}`;
      if (seen.has(key)) ctx.addIssue({ code: "custom", message: `duplicate edge ${key}` });
      seen.add(key);
    }
  });

export type Provider = z.infer<typeof Provider>;
export type ProviderKind = z.infer<typeof ProviderKind>;
export type Plan = z.infer<typeof Plan>;
export type Perk = z.infer<typeof Perk>;
export type Edge = z.infer<typeof Edge>;
export type EdgeKind = z.infer<typeof EdgeKind>;
export type Condition = z.infer<typeof Condition>;
export type Catalogue = z.infer<typeof Catalogue>;
export type CatalogueInput = z.input<typeof Catalogue>;
