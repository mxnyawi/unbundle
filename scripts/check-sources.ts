/**
 * Check every claim in data/catalogue.json against its live source page and
 * print a report. Read-only: it changes no files and stores nothing.
 *
 *   npm run check-sources            # every source
 *   npm run check-sources -- monzo   # only sources whose URL contains "monzo"
 *
 * The deployed Worker runs the same check on a schedule and keeps the live
 * site current; this is the local view of it.
 */
import { readFileSync } from "node:fs";
import { Catalogue } from "../data/schema";
import { claimsByUrl, claimsOf, judge } from "../worker/refresh/claims";
import { loose } from "../worker/refresh/text";
import { pageText } from "./lib/page-text";

const catalogue = Catalogue.parse(JSON.parse(readFileSync(new URL("../data/catalogue.json", import.meta.url), "utf8")));
const filter = process.argv[2];
const byUrl = [...claimsByUrl(claimsOf(catalogue))].filter(([url]) => !filter || url.includes(filter));

let missing = 0;
let blocked = 0;
let unquoted = 0;
for (const [url, claims] of byUrl) {
  const page = await pageText(url);
  if (!page.ok) {
    blocked++;
    console.log(`MANUAL  ${url} (${page.reason}): ${claims.map((c) => c.key).join(", ")}`);
    continue;
  }
  const text = loose(page.text);
  const verdicts = claims.map((c) => ({ c, v: judge(c, text) }));
  const bad = verdicts.filter((x) => x.v === "missing");
  unquoted += verdicts.filter((x) => x.v === "unquoted").length;
  missing += bad.length;
  console.log(`${bad.length ? "REVIEW " : "ok     "} ${url}`);
  for (const { c } of bad) console.log(`          ${c.key}: "${(c.quote ?? "").slice(0, 100)}"`);
}
console.log(`\n${byUrl.length} sources: ${missing} claims need review, ${blocked} sources refuse automated access, ${unquoted} claims carry no quote.`);
// A quote that vanished means the perk may have changed: fail, so GitHub tells
// the maintainers. Pages that refuse automated access only need a manual look.
if (missing > 0) process.exitCode = 1;
