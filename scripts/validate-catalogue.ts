/**
 * Build gate: data/catalogue.json must match the Zod schema, and every edge
 * must point somewhere real with a source and a quote. Run by `npm run build`
 * and in CI, so a bad catalogue edit can never ship.
 */
import { readFileSync } from "node:fs";
import { Catalogue } from "../data/schema";

const raw = JSON.parse(readFileSync(new URL("../data/catalogue.json", import.meta.url), "utf8"));
const parsed = Catalogue.safeParse(raw);

if (!parsed.success) {
  console.error("data/catalogue.json is invalid:\n");
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join(".") || "(root)"}: ${issue.message}`);
  }
  process.exit(1);
}

const c = parsed.data;
const today = new Date().toISOString().slice(0, 10);
const warnings: string[] = [];

// Nothing can have been checked in the future.
const future = [
  ...c.plans.map((p) => [`plan ${p.id}`, p.checkedAt] as const),
  ...c.perks.map((p) => [`perk ${p.id}`, p.checkedAt] as const),
  ...c.edges.map((e) => [`edge ${e.from} -> ${e.to}`, e.checkedAt] as const),
  ["updatedAt", c.updatedAt] as const,
].filter(([, date]) => date !== null && date > today);
if (future.length > 0) {
  for (const [what, date] of future) console.error(`  ${what}: checked on ${date}, which is in the future`);
  process.exit(1);
}

const reached = new Set(c.edges.map((e) => e.to));
const from = new Set(c.edges.map((e) => e.from));
for (const p of c.perks) if (!reached.has(p.id)) warnings.push(`perk ${p.id} is not included in any plan`);
for (const p of c.plans) if (!from.has(p.id) && !reached.has(p.id)) warnings.push(`plan ${p.id} has no edges`);
for (const e of c.edges) {
  const age = (Date.parse(today) - Date.parse(e.checkedAt)) / 86_400_000;
  if (age > 14) warnings.push(`edge ${e.from} -> ${e.to} last checked ${Math.round(age)} days ago`);
  if (e.expiresAt && e.expiresAt < today) warnings.push(`edge ${e.from} -> ${e.to} expired on ${e.expiresAt}`);
}
const groups = new Map<string, number>();
for (const e of c.edges) if (e.kind === "pickOne") groups.set(`${e.from}#${e.group}`, (groups.get(`${e.from}#${e.group}`) ?? 0) + 1);
// A quote of a few words ("Breakdown cover") is on any page that mentions the
// thing, so it cannot show the plan stopped including it. Worth a longer one.
for (const e of c.edges) {
  if (e.quote.trim().split(/\s+/).length < 4) warnings.push(`edge ${e.from} -> ${e.to} has a quote of under four words: "${e.quote}"`);
}
// A quote is one passage. Joining two with "..." proves each is on the page,
// not that they belong together.
for (const x of [...c.plans, ...c.perks, ...c.edges]) {
  const name = "from" in x ? `edge ${x.from} -> ${x.to}` : x.id;
  if (x.quote && /…|\.{3}/.test(x.quote)) warnings.push(`${name} joins passages with an ellipsis`);
}
for (const [g, n] of groups) if (n < 2) warnings.push(`pick-one group ${g} has only ${n} option`);

for (const w of warnings) console.warn(`warning: ${w}`);
console.log(
  `catalogue ok: ${c.providers.length} providers, ${c.plans.length} plans, ${c.perks.length} perks, ${c.edges.length} edges` +
    (warnings.length ? ` (${warnings.length} warnings)` : ""),
);
