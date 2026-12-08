// Facts the launch video reads straight from the app's catalogue, so they
// can't drift from what the app shows. verify.ts checks the rest.
import raw from "../../../data/catalogue.json";

type Plan = { id: string; providerId: string; name: string; priceMonthly: number | null; featured?: boolean };
type Edge = { from: string; to: string; kind: string; sourceUrl: string; quote: string };
const cat = raw as unknown as { providers: { id: string; name: string; kind: string }[]; plans: Plan[]; perks: { id: string; name: string }[]; edges: Edge[] };

const kindOf = (p: Plan) => cat.providers.find((x) => x.id === p.providerId)?.kind ?? "";
export type Column = "tv" | "bank" | "phone";
const columnOf = (p: Plan): Column | null => {
  const k = kindOf(p);
  if (k === "bank") return "bank";
  if (k === "mobile") return "phone";
  if (k === "tv" || k === "broadband") return "tv";
  return null;
};

/** Every plan's name, in catalogue order. */
export const PLAN_NAMES = cat.plans.map((p) => p.name);

/** Plans that include Netflix, by name. */
export const NETFLIX_PLANS = new Set(cat.edges.filter((e) => e.to === "netflix").map((e) => cat.plans.find((p) => p.id === e.from)?.name ?? e.from));

/** A few plans per column for the "organise" beat: featured first, then by name. */
export function columns(perColumn: number): Record<Column, string[]> {
  const out: Record<Column, Plan[]> = { tv: [], bank: [], phone: [] };
  for (const p of cat.plans) {
    const c = columnOf(p);
    if (c) out[c].push(p);
  }
  const pick = (ps: Plan[]) =>
    [...ps]
      .sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || a.name.localeCompare(b.name))
      .slice(0, perColumn)
      .map((p) => p.name);
  return { tv: pick(out.tv), bank: pick(out.bank), phone: pick(out.phone) };
}

/** What a plan includes, by name, and the provider's own words for one of them. */
export function includes(planId: string) {
  return cat.edges.filter((e) => e.from === planId && e.kind === "included").map((e) => cat.perks.find((p) => p.id === e.to)?.name ?? e.to);
}
export function proof(planId: string, perkId: string) {
  const e = cat.edges.find((x) => x.from === planId && x.to === perkId);
  if (!e) throw new Error(`no edge ${planId} → ${perkId}`);
  return { quote: e.quote, domain: new URL(e.sourceUrl).hostname.replace(/^www\./, "") };
}

export const COUNT = { plans: cat.plans.length, perks: cat.perks.length, providers: cat.providers.length };
