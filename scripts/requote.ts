/**
 * Apply a reviewed set of quote corrections to data/catalogue.json.
 *
 *   npx tsx scripts/requote.ts research/2026-12-08/requote.json
 *
 * Each key is a claim ("plan:<id>", "perk:<id>" or "edge:<from>-><to>") and
 * each value says what to change. Every new quote is checked against the live
 * page first; if any is missing, nothing is written.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Catalogue } from "../data/schema";
import { hasQuote, loose } from "../worker/refresh/text";
import { pageText } from "./lib/page-text";

type Change = {
  quote?: string | null;
  sourceUrl?: string;
  drop?: string;
  priceMonthly?: number | null;
  directPriceMonthly?: number | null;
  directPlanName?: string | null;
  why?: string;
};

const file = process.argv[2];
if (!file) throw new Error("usage: tsx scripts/requote.ts <requote.json>");
const changes = Object.entries(JSON.parse(readFileSync(file, "utf8")) as Record<string, Change>).filter(([k]) => !k.startsWith("_"));
const catalogueUrl = new URL("../data/catalogue.json", import.meta.url);
const raw = JSON.parse(readFileSync(catalogueUrl, "utf8"));
const today = new Date().toISOString().slice(0, 10);

type Claim = { sourceUrl?: string | null; quote?: string; checkedAt?: string | null; [k: string]: unknown };
function find(key: string): { list: Claim[]; index: number } {
  const [kind, rest] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
  if (kind === "edge") {
    const [from, to] = rest.split("->");
    const index = raw.edges.findIndex((e: Claim) => e.from === from && e.to === to);
    return { list: raw.edges, index };
  }
  const list = kind === "plan" ? raw.plans : raw.perks;
  return { list, index: list.findIndex((p: Claim) => p.id === rest) };
}

let failed = 0;
for (const [key, change] of changes) {
  const { list, index } = find(key);
  if (index < 0 && change.drop) continue; // already dropped
  if (index < 0) {
    console.log(`MISSING  ${key}: not in the catalogue`);
    failed++;
    continue;
  }
  const claim = list[index]!;
  if (change.drop) continue;
  if (typeof change.quote === "string") {
    const url = change.sourceUrl ?? claim.sourceUrl;
    if (!url) {
      console.log(`NO URL   ${key}`);
      failed++;
      continue;
    }
    const page = await pageText(url);
    if (!page.ok) {
      console.log(`BLOCKED  ${key}: ${page.reason}`);
      failed++;
    } else if (!hasQuote(loose(page.text), change.quote)) {
      console.log(`NOT SEEN ${key}: "${change.quote.slice(0, 90)}"`);
      failed++;
    } else console.log(`ok       ${key}`);
  }
}
if (failed) {
  console.log(`\n${failed} changes could not be verified. Nothing written.`);
  process.exit(1);
}

// Every change is verified: apply them.
const dropped = new Set<string>();
for (const [key, change] of changes) {
  const { list, index } = find(key);
  if (index < 0) continue;
  const claim = list[index]!;
  if (change.drop) {
    list.splice(index, 1);
    if (!key.startsWith("edge:")) dropped.add(key.slice(key.indexOf(":") + 1));
    continue;
  }
  if (change.sourceUrl) claim.sourceUrl = change.sourceUrl;
  if (change.quote === null) delete claim.quote;
  else if (typeof change.quote === "string") claim.quote = change.quote;
  if ("priceMonthly" in change) claim.priceMonthly = change.priceMonthly;
  if ("directPriceMonthly" in change) claim.directPriceMonthly = change.directPriceMonthly;
  if ("directPlanName" in change) claim.directPlanName = change.directPlanName;
  claim.checkedAt = today;
}
raw.edges = raw.edges.filter((e: { from: string; to: string }) => !dropped.has(e.from) && !dropped.has(e.to));
raw.updatedAt = today;
Catalogue.parse(raw);
writeFileSync(catalogueUrl, `${JSON.stringify(raw, null, 2)}\n`);
console.log(`\nApplied ${changes.length} changes.`);
