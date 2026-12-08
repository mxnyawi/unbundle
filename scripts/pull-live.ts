/**
 * Bring what the live site has learned back into git, so the repository stays
 * the record. Copies confirmed dates, new wording, changed prices, added perks
 * and taken-down claims from the live catalogue into data/catalogue.json,
 * keeping the file's own layout. A person reviews the result as a pull request.
 *
 *   SITE_URL=https://unbundle.example npx tsx scripts/pull-live.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Catalogue } from "../data/schema";

const site = process.env.SITE_URL;
if (!site) {
  console.log("SITE_URL is not set: nothing to pull.");
  process.exit(0);
}

const res = await fetch(new URL("/api/catalogue", site), { headers: { "user-agent": "unbundle-sync" } });
if (!res.ok) throw new Error(`live catalogue: HTTP ${res.status}`);
const live = Catalogue.parse(await res.json());
const file = new URL("../data/catalogue.json", import.meta.url);
const raw = JSON.parse(readFileSync(file, "utf8"));

const plans = new Map(live.plans.map((p) => [p.id, p]));
for (const p of raw.plans) {
  const l = plans.get(p.id);
  if (!l) continue;
  p.priceMonthly = l.priceMonthly;
  if (l.quote) p.quote = l.quote;
  else delete p.quote;
  p.checkedAt = l.checkedAt;
}
const perks = new Map(live.perks.map((p) => [p.id, p]));
for (const p of raw.perks) {
  const l = perks.get(p.id);
  if (!l) continue;
  p.directPriceMonthly = l.directPriceMonthly;
  if (l.quote) p.quote = l.quote;
  else delete p.quote;
  p.checkedAt = l.checkedAt;
}
const key = (e: { from: string; to: string }) => `${e.from}->${e.to}`;
const edges = new Map(live.edges.map((e) => [key(e), e]));
const before = raw.edges.length;
raw.edges = raw.edges.filter((e: { from: string; to: string }) => edges.has(key(e)));
const retired = before - raw.edges.length;
const known = new Set(raw.edges.map(key));
for (const e of raw.edges) {
  const l = edges.get(key(e))!;
  e.quote = l.quote;
  e.checkedAt = l.checkedAt;
}
let added = 0;
for (const l of live.edges) {
  if (known.has(key(l))) continue;
  raw.edges.push({ from: l.from, to: l.to, kind: l.kind, sourceUrl: l.sourceUrl, quote: l.quote, checkedAt: l.checkedAt });
  added++;
}
raw.updatedAt = live.updatedAt;
Catalogue.parse(raw);
writeFileSync(file, `${JSON.stringify(raw, null, 2)}\n`);
console.log(`Pulled ${site}: ${added} edges added, ${retired} taken down.`);
