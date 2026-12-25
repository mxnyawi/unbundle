// Checks every plan, perk, price and sum the shorts show or their captions
// state: npx tsx shorts/verify.ts [--live]. --live asks the running site
// instead of the catalogue in this repository. Exits non-zero on a mismatch.
import { bundled } from "../../../src/lib/catalogue-core";
import { indexCatalogue, monthlyPriceOf, nameOf, reach } from "../../../src/lib/reach";
import { REELS } from "../src/shorts/beats";
import pile from "../src/shorts/generated/pile.json";
import map from "../public/shorts/map.json";

const live = process.argv.includes("--live");
const data: typeof bundled = live ? await fetch("https://unbundle.uk/api/catalogue").then((r) => r.json()).then((j) => j.catalogue ?? j) : bundled;
const ix = indexCatalogue(data);
const today = new Date().toISOString().slice(0, 10);
let bad = 0;
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) bad++;
};
const id = (name: string) => [...data.plans, ...data.perks].find((n) => n.id === name || nameOf(ix, n.id) === name)?.id ?? `missing:${name}`;
const price = (name: string, pence: number) => {
  const real = monthlyPriceOf(ix, id(name), new Set());
  check(real === pence, `${name} is ${pence}p a month (${real})`);
};
const has = (plan: string, perk: string) => check(data.edges.some((e) => e.from === id(plan) && e.to === id(perk)), `${plan} comes with ${perk}`);

// 1. Shake it out
for (const thing of pile.items) thing.price ? price(thing.label, Math.round(Number(String(thing.price).replace("£", "")) * 100)) : has(thing.from === "tv" ? "Sky Ultimate TV" : "Monzo Max", thing.label);
const shaken = reach(ix, { paid: ["Sky Ultimate TV", "Monzo Max", "Netflix", "Disney+", "Uber One"].map(id), annual: [] }, today);
check(shaken.includedCount === 13, `13 things fall out (${shaken.includedCount})`);
check(shaken.saving === 1997, `three doubles are £19.97 a month (${shaken.saving}p)`);
check(1997 * 12 === 23964, "£239.64 a year");

// 2. Comes with
for (const p of REELS.perk) {
  const plan = REELS.plan.filter((s) => s.at < p.at).at(-1)!.text;
  const real = { "A bank account": "Barclays Blue Rewards", "A phone plan": "Three Complete SIM" }[plan] ?? plan;
  has(real, p.text);
  for (const s of REELS.plan) if (s.at > p.at && s.at < (REELS.perk[REELS.perk.indexOf(p) + 1]?.at ?? 99)) if (s.text === "Barclays Blue Rewards" || s.text === "Three Complete SIM") has(s.text, p.text);
}
price("Barclays Blue Rewards", 500);
price("Netflix", 799);
check(799 * 12 === 9588, "£95.88 a year");
check(data.plans.length === 51, `51 UK plans (${data.plans.length})`);

// 3. Sausage roll
for (const n of ["Greggs treat", "Railcard", "Vue cinema ticket", "Uber One", "YouTube Premium Lite"]) has("Monzo Perks", n);
check(data.edges.filter((e) => e.from === id("Monzo Perks")).length === 5, "Monzo Perks has five extras");
price("Monzo Perks", 900);
price("Uber One", 499);
check(!!map.payToo, "the tap lands on the page's own button");

console.log(bad ? `\n${bad} wrong` : `\nEvery fact in the shorts matches ${live ? "the live site" : "the catalogue"}.`);
process.exit(bad ? 1 : 0);
