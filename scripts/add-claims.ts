/**
 * Add reviewed providers, plans, perks and edges to data/catalogue.json.
 *
 *   npx tsx scripts/add-claims.ts research/2026-12-08/additions.json
 *
 * Every quote is checked on its live page first, and a priced plan's quote
 * must state that price. If anything fails, nothing is written. Re-running is
 * safe: entries already present are left alone.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Catalogue } from "../data/schema";
import { hasQuote, loose, quoteStatesPrice } from "../worker/refresh/text";
import { pageText } from "./lib/page-text";

type Claim = { sourceUrl?: string | null; quote?: string; [k: string]: unknown };
const input = JSON.parse(readFileSync(process.argv[2]!, "utf8"));
const file = new URL("../data/catalogue.json", import.meta.url);
const raw = JSON.parse(readFileSync(file, "utf8"));
const today = new Date().toISOString().slice(0, 10);

const checks: { label: string; url: string; quote: string; pence?: number | null }[] = [];
for (const p of input.plans) checks.push({ label: `plan:${p.id}`, url: p.sourceUrl, quote: p.quote, pence: p.priceMonthly });
for (const p of input.perksToPlans) {
  const perk = raw.perks.find((x: Claim) => x.id === p.id) ?? raw.plans.find((x: Claim) => x.id === p.id);
  checks.push({ label: `plan:${p.id}`, url: perk.sourceUrl, quote: p.quote, pence: p.priceMonthly });
}
for (const e of input.edges) checks.push({ label: `edge:${e.from}->${e.to}`, url: e.sourceUrl, quote: e.quote });

let failed = 0;
for (const c of checks) {
  const page = await pageText(c.url);
  const ok = page.ok && hasQuote(loose(page.text), c.quote) && (!c.pence || quoteStatesPrice(c.quote, c.pence));
  if (!ok) failed++;
  console.log(`${ok ? "ok      " : "FAILED  "}${c.label}${page.ok ? "" : ` (${page.reason})`}`);
}
if (failed) {
  console.log(`\n${failed} claims could not be verified. Nothing written.`);
  process.exit(1);
}

const has = (list: { id: string }[], id: string) => list.some((x) => x.id === id);
for (const p of input.providers) if (!has(raw.providers, p.id)) raw.providers.push(p);
for (const p of input.perksToPlans) {
  const i = raw.perks.findIndex((x: Claim) => x.id === p.id);
  if (i < 0) continue;
  const [perk] = raw.perks.splice(i, 1);
  raw.plans.push({
    id: perk.id,
    providerId: p.providerId,
    name: perk.name,
    priceMonthly: p.priceMonthly,
    ...(perk.cancelUrl ? { cancelUrl: perk.cancelUrl } : {}),
    sourceUrl: perk.sourceUrl,
    quote: p.quote,
    checkedAt: today,
  });
}
for (const p of input.plans) if (!has(raw.plans, p.id)) raw.plans.push({ ...p, checkedAt: today });
for (const p of input.perks) if (!has(raw.perks, p.id) && !has(raw.plans, p.id)) raw.perks.push({ ...p, checkedAt: p.sourceUrl ? today : null });
for (const e of input.edges) {
  if (!raw.edges.some((x: { from: string; to: string }) => x.from === e.from && x.to === e.to)) raw.edges.push({ ...e, checkedAt: today });
}
raw.providers.sort((a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id));
raw.updatedAt = today;
Catalogue.parse(raw);
writeFileSync(file, `${JSON.stringify(raw, null, 2)}\n`);
console.log(`\nAdded. ${raw.providers.length} providers, ${raw.plans.length} plans, ${raw.perks.length} perks, ${raw.edges.length} edges.`);
