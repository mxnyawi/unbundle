/**
 * What a comparison page says: /compare/ee-all-rounder-vs-ee-full-works.
 * Pure, like plan-page.ts, so the Worker, the browser and the tests get the
 * same words from the same catalogue. What each plan brings, and how, comes
 * from planFacts(), so this page and the plans' own never differ.
 *
 * The pairs are written out by hand on purpose. Each is one people really
 * type into Google ("ee all rounder vs full works", read from its suggestions
 * on 28 December 2026). Every possible pair would be over a thousand pages
 * nobody asked for, which search engines count against a site.
 *
 * A pair belongs here only if the catalogue holds what really separates the
 * two. Barclays Travel Pack and Travel Plus Pack differ in where they cover
 * you, which it does not say, so a page about them would mislead.
 */
import { formatPence } from "./money";
import { COMMON, inWords, list, planFacts, planPrice, type PlanFacts } from "./plan-page";
import { nameOf, type Indexed } from "./reach";
import { termsOf, wayOf, type Way } from "./service-page";

export const PAIRS: readonly (readonly [string, string])[] = [
  ["ee-all-rounder", "ee-full-works"],
  ["ee-full-works", "o2-ultimate-plan"],
  ["o2-classic-plan", "o2-plus-plan"],
  ["o2-plus-plan", "o2-ultimate-plan"],
  ["monzo-perks", "monzo-max"],
  ["monzo-max", "nationwide-flexplus"],
  ["natwest-reward-silver", "natwest-reward-platinum"],
  ["sky-essential-tv", "sky-ultimate-tv"],
  ["pc-game-pass", "xbox-game-pass-ultimate"],
];

/** How one plan brings one thing: "Included", and "Standard with adverts" under it. */
export interface Cell {
  way: Way;
  terms: string[];
}

export interface Row {
  id: string;
  name: string;
  /** Null when the plan does not bring it. */
  cells: [Cell | null, Cell | null];
}

export interface CompareFacts {
  slug: string;
  plans: [PlanFacts, PlanFacts];
  title: string;
  answer: string;
  rows: Row[];
}

export const pairSlug = (a: string, b: string) => `${a}-vs-${b}`;
export const comparePath = (slug: string) => `/compare/${slug}`;
/** The pair a path asks for, listed or not. Null for any other page. */
export function compareSlugOf(path: string): string | null {
  return path.match(/^\/compare\/([^/]+)\/?$/)?.[1] ?? null;
}

/** The comparisons there are today: both plans still have to be in the catalogue. */
export function comparisons(ix: Indexed, withPlan?: string): { slug: string; title: string; ids: readonly [string, string] }[] {
  return PAIRS.filter((ids) => ids.every((id) => ix.plans.has(id)) && (!withPlan || ids.includes(withPlan))).map((ids) => ({
    slug: pairSlug(...ids),
    title: `${nameOf(ix, ids[0])} vs ${nameOf(ix, ids[1])}`,
    ids,
  }));
}

function priceWords([a, b]: [PlanFacts, PlanFacts]): string {
  const [pa, pb] = [a.plan.priceMonthly, b.plan.priceMonthly];
  if (pa == null || pb == null) {
    const known = [a, b].filter((f) => f.plan.priceMonthly != null || f.plan.priceAnnual != null);
    return known.map((f) => `${f.plan.name} is ${planPrice(f.plan)}.`).join(" ");
  }
  if (pa === pb) return pa === 0 ? "Neither has a monthly fee." : `Both cost ${formatPence(pa)} a month.`;
  const [dear, cheap] = pa > pb ? [a, b] : [b, a];
  return `${dear.plan.name} costs ${formatPence(Math.abs(pa - pb))} a month more than ${cheap.plan.name}.`;
}

/** How many things a plan lets you choose, over all its lists. */
function picksOf(f: PlanFacts): number {
  const lists = new Map<string, number>();
  for (const { result } of f.items) if (result.edge.kind === "pickOne") lists.set(result.edge.group ?? "", result.edge.picks ?? 1);
  return [...lists.values()].reduce((x, y) => x + y, 0);
}

function trialWords(f: PlanFacts): string {
  const trials = f.items.filter((i) => i.result.edge.kind === "trial");
  const lengths = [...new Set(trials.map((i) => i.result.edge.duration ?? ""))];
  if (trials.length === 0) return "";
  const long = lengths.length === 1 && lengths[0] ? ` for up to ${lengths[0]}` : " for a limited time";
  return `${f.plan.name} offers ${inWords(trials.length)} ${trials.length === 1 ? "subscription" : "subscriptions"} free${long}.`;
}

export function compareFacts(ix: Indexed, slug: string, today: string): CompareFacts | null {
  const pair = comparisons(ix).find((c) => c.slug === slug);
  if (!pair) return null;
  const [a, b] = pair.ids.map((id) => planFacts(ix, id, today));
  if (!a || !b) return null;
  const plans: [PlanFacts, PlanFacts] = [a, b];

  const cell = (f: PlanFacts, id: string): Cell | null => {
    const of = f.items.filter((i) => i.id === id);
    if (of.length === 0) return null;
    // The items come surest first, so the first one is the way that counts.
    return { way: wayOf(of[0]!), terms: termsOf(of[0]!) };
  };
  const rows = [...new Set([...a.items, ...b.items].map((i) => i.id))].map((id): Row => ({ id, name: nameOf(ix, id), cells: [cell(a, id), cell(b, id)] }));
  const rank = ({ cells: [x, y] }: Row) => (x && y ? 0 : y ? 1 : 2);
  rows.sort((x, y) => rank(x) - rank(y));

  const said = (of: Row[]) => list(of.map((r) => COMMON[r.id] ?? r.name));
  const sure = (c: Cell | null) => c?.way === "included";
  const parts = [priceWords(plans)];
  const both = rows.filter((r) => sure(r.cells[0]) && sure(r.cells[1]));
  if (both.length > 0) parts.push(`Both include ${said(both)}.`);
  plans.forEach((f, n) => {
    const only = rows.filter((r) => sure(r.cells[n]!) && !r.cells[1 - n]);
    if (only.length > 0) parts.push(`Only ${f.plan.name} includes ${said(only)}.`);
  });
  const [pa, pb] = plans.map(picksOf);
  const extras = (n: number) => `${inWords(n)} ${n === 1 ? "extra" : "extras"} from a list`;
  if (pa! > 0 && pa === pb) parts.push(`Each lets you pick ${extras(pa!)}.`);
  else plans.forEach((f, n) => [pa, pb][n]! > 0 && parts.push(`${f.plan.name} lets you pick ${extras([pa, pb][n]!)}.`));
  for (const f of plans) parts.push(trialWords(f));
  return { slug, plans, title: pair.title, answer: parts.filter(Boolean).join(" "), rows };
}
