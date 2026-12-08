// Checks every fact in src/facts.ts against the app's engine and catalogue.
// Run: npx tsx verify.ts (from marketing/video). Exits non-zero on any mismatch.
import { bundled } from "../../src/lib/catalogue-core";
import { indexCatalogue, monthlyPriceOf, reach } from "../../src/lib/reach";
import { COUNTS, INCLUDED_WITH, PLAN_INCLUDES, PLAN_OPTIONS, PLAN_PRICES, PRICES, RECEIPT, SCENARIOS } from "./src/facts";
import { nameOf } from "../../src/lib/reach";

const ix = indexCatalogue(bundled);
const TODAY = "2026-12-08";
let bad = 0;
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) bad++;
};

for (const [id, pence] of Object.entries({ ...PRICES, ...PLAN_PRICES })) {
  const real = monthlyPriceOf(ix, id, new Set());
  check(real === pence, `${id} costs ${pence}p a month (catalogue: ${real})`);
}

for (const [perk, plan] of INCLUDED_WITH) {
  const result = reach(ix, { paid: [plan], annual: [] }, TODAY);
  const edge = result.edges.find((e) => e.edge.from === plan && e.edge.to === perk);
  check(!!edge && (edge.state === "active" || edge.state === "option"), `${perk} comes with ${plan} (${edge?.state ?? "no edge"})`);
}

for (const [name, s] of Object.entries(SCENARIOS)) {
  const result = reach(ix, { paid: [...s.paid], annual: [] }, TODAY);
  check(result.saving === s.saving, `scenario ${name} saves ${s.saving}p (engine: ${result.saving})`);
}

for (const [plan, names] of Object.entries(PLAN_INCLUDES)) {
  const result = reach(ix, { paid: [plan], annual: [] }, TODAY);
  const real = result.edges.filter((e) => e.edge.from === plan && e.state === "active").map((e) => nameOf(ix, e.edge.to)).sort();
  check(JSON.stringify(real) === JSON.stringify([...names].sort()), `${plan} includes ${names.join(", ")} (engine: ${real.join(", ")})`);
}
for (const [plan, names] of Object.entries(PLAN_OPTIONS)) {
  const result = reach(ix, { paid: [plan], annual: [] }, TODAY);
  const real = result.edges.filter((e) => e.edge.from === plan && e.state === "option").map((e) => nameOf(ix, e.edge.to)).sort();
  check(JSON.stringify(real) === JSON.stringify([...names].sort()), `${plan} lets you pick one of ${names.join(", ")} (engine: ${real.join(", ")})`);
}
// Direction B's wrong answer: Apple TV+ is not part of Sky Ultimate TV.
const sky = reach(ix, { paid: ["sky-ultimate-tv"], annual: [] }, TODAY);
check(!sky.edges.some((e) => e.edge.from === "sky-ultimate-tv" && e.edge.to === "apple-tv-plus"), "Apple TV+ is not in Sky Ultimate TV");

// Direction C's receipt: every line is the catalogue price, and the sums add up.
const byName = new Map([...bundled.plans, ...bundled.perks].map((n) => [nameOf(ix, n.id), n.id]));
for (const [name, pence] of RECEIPT.lines) {
  const id = byName.get(name);
  check(!!id && monthlyPriceOf(ix, id, new Set()) === pence, `receipt: ${name} ${pence}p (catalogue: ${id ? monthlyPriceOf(ix, id, new Set()) : "missing"})`);
}
check(RECEIPT.lines.reduce((n, [, p]) => n + p, 0) === RECEIPT.total, `receipt total is ${RECEIPT.total}p`);
check(RECEIPT.total - SCENARIOS.stack.saving === RECEIPT.without, `receipt without the doubles is ${RECEIPT.without}p`);
check(
  JSON.stringify(RECEIPT.lines.map(([n]) => byName.get(n)).sort()) === JSON.stringify([...SCENARIOS.stack.paid].sort()),
  "receipt lists exactly the stack scenario",
);

const stack = reach(ix, { paid: [...SCENARIOS.stack.paid], annual: [] }, TODAY);
check(stack.overlaps.length === 4, `the stack has 4 doubles (engine: ${stack.overlaps.length})`);

const netflixPlans = new Set(bundled.edges.filter((e) => e.to === "netflix").map((e) => e.from)).size;
check(netflixPlans === COUNTS.netflixPlans, `Netflix comes with ${COUNTS.netflixPlans} plans (catalogue: ${netflixPlans})`);
const monzo = reach(ix, { paid: ["monzo-max"], annual: [] }, TODAY);
check(monzo.includedCount === COUNTS.monzoMaxExtras, `Monzo Max has ${COUNTS.monzoMaxExtras} extras (engine: ${monzo.includedCount})`);
check(bundled.providers.length === COUNTS.providers, `${COUNTS.providers} providers (catalogue: ${bundled.providers.length})`);
check(bundled.plans.length === COUNTS.plans, `${COUNTS.plans} plans (catalogue: ${bundled.plans.length})`);

if (bad) {
  console.error(`\n${bad} fact(s) don't match the app.`);
  process.exit(1);
}
console.log("\nEvery fact matches the app.");
