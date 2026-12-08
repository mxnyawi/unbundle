/**
 * Bring what the live site has learned back into git, so the repository stays
 * the record. Copies confirmed dates, new wording, changed prices, moved
 * pages, new plans, perks and links, and taken-down claims from the live
 * catalogue into data/catalogue.json, keeping the file's own layout.
 *
 * In GitHub Actions it also says whether anything changed, and whether so
 * much was taken down that a person should look before it is merged.
 *
 *   SITE_URL=https://unbundle.example npx tsx scripts/pull-live.ts
 */
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { Catalogue } from "../data/schema";
import { bundled } from "../src/lib/catalogue-core";
import { basisOf } from "../worker/refresh/basis";
import { describe, mergeLive, shouldHold, type RawCatalogue } from "./lib/merge-live";

const site = process.env.SITE_URL;
if (!site) {
  console.log("SITE_URL is not set: nothing to pull.");
  process.exit(0);
}

const res = await fetch(new URL("/api/catalogue", site), { headers: { "user-agent": "unbundle-sync" }, signal: AbortSignal.timeout(30_000) });
if (!res.ok) throw new Error(`live catalogue: HTTP ${res.status}`);
// The live copy is only safe to pull when it was built from the data in this
// checkout. If main is ahead of the deployed site, pulling would undo edits a
// person has made since, so wait for the next deploy and refresh.
const basis = res.headers.get("x-catalogue-basis");
if (basis !== basisOf(bundled)) {
  console.log(basis ? "The live site was built from other data than this checkout: nothing pulled." : "The live site is serving its bundled copy: nothing to pull.");
  process.exit(0);
}
const live = Catalogue.parse(await res.json());
const file = new URL("../data/catalogue.json", import.meta.url);
const before = readFileSync(file, "utf8");
const raw = JSON.parse(before) as RawCatalogue;

const merged = mergeLive(raw, live);
Catalogue.parse(raw);
const after = `${JSON.stringify(raw, null, 2)}\n`;
writeFileSync(file, after);
const hold = shouldHold(merged);
console.log(`Pulled ${site}: ${merged.edgesAdded.length} links, ${merged.plansAdded.length} plans and ${merged.perksAdded.length} perks added, ${merged.edgesRetired.length} links taken down.`);
if (hold) console.log("A lot was taken down at once: left for a person to look at.");

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `changed=${after !== before}\nhold=${hold}\n`);
  if (process.env.SYNC_SUMMARY) writeFileSync(process.env.SYNC_SUMMARY, describe(merged, site));
}
