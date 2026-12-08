/**
 * Run the daily freshness check locally against the live source pages and
 * print a report. Read-only: it changes no files and stores nothing.
 *
 *   npm run check-sources            # every source
 *   npm run check-sources -- monzo   # only sources whose URL contains "monzo"
 */
import { readFileSync } from "node:fs";
import { Catalogue } from "../data/schema";
import { checkSource, sourcesOf } from "../worker/sources";

const catalogue = Catalogue.parse(JSON.parse(readFileSync(new URL("../data/catalogue.json", import.meta.url), "utf8")));
const filter = process.argv[2];
const sources = sourcesOf(catalogue).filter((s) => !filter || s.url.includes(filter));
const now = new Date().toISOString();

let problems = 0;
let changed = 0;
for (const source of sources) {
  const r = await checkSource(source, null, now);
  const mark = r.state === "ok" ? "ok      " : r.state === "quote-missing" ? "REVIEW  " : "MANUAL  ";
  if (r.state !== "ok") problems++;
  if (r.state === "quote-missing") changed++;
  console.log(`${mark}${source.url}`);
  for (const q of r.missingQuotes) console.log(`          missing: "${q.slice(0, 100)}${q.length > 100 ? "…" : ""}"`);
}
console.log(`\n${sources.length} sources, ${problems} need a person to look.`);
// A quote that vanished means the perk may have changed: fail, so GitHub tells
// the maintainers. Pages that refuse automated access only need a manual look.
if (changed > 0) process.exitCode = 1;
