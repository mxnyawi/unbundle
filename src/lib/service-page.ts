/**
 * What a subscription's own page says: /with/<id>, "Which UK plans include
 * Netflix?". The other way round from a plan's page (plan-page.ts), and pure
 * for the same reason: the Worker, the browser and the tests get the same
 * words from the same catalogue.
 *
 * Whether a plan brings it, lets you pick it or only offers it comes from
 * reach(), through planFacts(), so this page and the plan's own never differ.
 */
import type { Plan } from "../../data/schema";
import { groupOf } from "./groups";
import { formatPence } from "./money";
import { COMMON, IF, inWords, list, planFacts, planPrice, type PlanItem } from "./plan-page";
import { conditionsOf, isLive, nameOf, type Indexed } from "./reach";

/** How a plan brings it, surest first. */
export type Way = "included" | "pick" | "offer";

export interface Bringer {
  plan: Plan;
  way: Way;
  item: PlanItem;
  /** "Standard with adverts", "Free for up to 3 months", "If you're 18 to 24" */
  terms: string[];
}

export interface ServiceFacts {
  id: string;
  name: string;
  question: string;
  answer: string;
  /** What it costs with no plan: "On its own, Netflix Standard with adverts is £7.99 a month." Null when no price is known. */
  alone: string | null;
  bringers: Bringer[];
  /** Plans that bring one of the plans above: EE Full Works can bring Apple One, which brings Apple Music. */
  through: { via: Plan; from: Plan[] }[];
}

const PLURAL: ReadonlySet<string> = new Set(["greggs-treat", "cinema-tickets"]);
const NAMED = 5;
/** "A, B, C, D and seven more": the cards below name every one. */
const shortened = (names: string[]) => (names.length <= NAMED ? names : [...names.slice(0, NAMED - 1), `${inWords(names.length - NAMED + 1)} more`]);

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function plansBringing(ix: Indexed, id: string, today: string): Plan[] {
  const plans = (ix.incoming.get(id) ?? [])
    .map((i) => ix.catalogue.edges[i]!)
    .filter((e) => isLive(e, today))
    .map((e) => ix.plans.get(e.from))
    .filter((p): p is Plan => p !== undefined);
  return [...new Set(plans)];
}

const memo = new WeakMap<Indexed, { today: string; ids: string[] }>();
/** Every subscription that some plan brings today, by name: each has a page of its own. */
export function serviceIds(ix: Indexed, today: string): string[] {
  const was = memo.get(ix);
  if (was?.today === today) return was.ids;
  const ids = [...new Set([...ix.catalogue.perks.map((p) => p.id), ...ix.catalogue.edges.map((e) => e.to)])]
    .filter((id) => plansBringing(ix, id, today).length > 0)
    .sort((a, b) => nameOf(ix, a).localeCompare(nameOf(ix, b), "en"));
  memo.set(ix, { today, ids });
  return ids;
}

export function wayOf(item: PlanItem): Way {
  if (item.result.state === "active") return "included";
  return item.result.edge.kind === "pickOne" ? "pick" : "offer";
}

export function termsOf(item: PlanItem): string[] {
  const { edge, state } = item.result;
  const out: string[] = [];
  if (edge.tier) out.push(edge.tier);
  if (edge.kind === "pickOne" && edge.picks && edge.picks > 1) out.push(`one of the ${inWords(edge.picks)} you pick`);
  if (edge.kind === "trial") out.push(edge.duration ? `free for up to ${edge.duration}` : "free for a limited time");
  if (edge.kind === "conditional" && state !== "active") {
    const when = conditionsOf(edge).map((c) => IF[c]);
    out.push(...(when.length ? when : ["if you meet the provider's conditions"]));
  }
  return out.map(capital);
}

export function serviceFacts(ix: Indexed, id: string, today: string): ServiceFacts | null {
  if (!serviceIds(ix, today).includes(id)) return null;
  const RANK: Record<Way, number> = { included: 0, pick: 1, offer: 2 };
  const price = (p: Plan) => p.priceMonthly ?? Number.POSITIVE_INFINITY;
  const bringers = plansBringing(ix, id, today)
    .flatMap((plan): Bringer[] => {
      const item = planFacts(ix, plan.id, today)?.items.find((i) => i.id === id);
      return item ? [{ plan, item, way: wayOf(item), terms: termsOf(item) }] : [];
    })
    .sort((a, b) => RANK[a.way] - RANK[b.way] || price(a.plan) - price(b.plan) || a.plan.name.localeCompare(b.plan.name, "en"));

  const name = nameOf(ix, id);
  const perk = ix.perks.get(id);
  const own = ix.plans.get(id);
  const alone =
    perk?.directPriceMonthly != null
      ? `On its own, ${perk.directPlanName ?? name} is ${formatPence(perk.directPriceMonthly)} a month.`
      : own && planPrice(own) !== "no public price"
        ? `On its own, ${name} is ${planPrice(own)}.`
        : null;
  const said = COMMON[id] ?? name;
  const by = (way: Way) => shortened(bringers.filter((b) => b.way === way).map((b) => b.plan.name));
  const [included, pick, offer] = [by("included"), by("pick"), by("offer")];
  const parts: string[] = [];
  const plural = PLURAL.has(id);
  // A brand keeps its own small letter (discovery+, tastecard); a kind of cover starts a sentence like any word.
  const it = () => (parts.length === 0 ? (COMMON[id] ? capital(said) : said) : plural ? "They" : "It");
  const verb = (one: string, many: string) => (plural ? many : one);
  if (included.length > 0) parts.push(`${it()} ${verb("comes", "come")} with ${list(included)}.`);
  if (pick.length > 0) parts.push(`${it()} ${verb("is", "are")} one of the extras you can pick with ${list(pick)}.`);
  if (offer.length > 0) parts.push(`${it()} ${verb("is", "are")} an offer with conditions on ${list(offer)}.`);

  // Only the bank accounts page can say so: a card or a phone plan among them makes it "plans".
  const banks = bringers.every((b) => groupOf(ix, b.plan.id) === "bank" && b.plan.note !== "Credit card");
  return {
    id,
    name,
    question: `Which UK ${banks ? "bank accounts" : "plans"} include ${said}?`,
    answer: parts.join(" "),
    alone,
    bringers,
    through: bringers
      .map((b) => ({ via: b.plan, from: plansBringing(ix, b.plan.id, today) }))
      .filter((t) => t.from.length > 0),
  };
}

export const servicePath = (id: string) => `/with/${id}`;
/** The subscription a path asks for, listed or not. Null for any other page. */
export function serviceIdOf(path: string): string | null {
  return path.match(/^\/with\/([^/]+)\/?$/)?.[1] ?? null;
}
