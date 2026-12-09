/**
 * Ask the live site whether it needs a person. The site keeps itself up to
 * date, so this is the alarm for when it cannot: the job has stopped, the
 * live data will not rebuild, the models have gone, or a page that refuses
 * automated reads is due a check by hand.
 *
 *   SITE_URL=https://unbundle.example npx tsx scripts/check-health.ts
 *
 * Prints the findings as Markdown. In GitHub Actions it also sets `ok`, and
 * writes the findings to the file named in HEALTH_REPORT.
 */
import { appendFileSync, writeFileSync } from "node:fs";

type Health = { ok?: boolean; serving?: string; lastRunAt?: string | null; attention?: { code: string; detail: string }[] };

const site = process.env.SITE_URL;
if (!site) {
  console.log("SITE_URL is not set: nothing to check.");
  process.exit(0);
}

const WHAT_TO_DO: Record<string, string> = {
  stalled: "Open the Worker in the Cloudflare dashboard and check its cron trigger and recent errors.",
  unpublished: "Run `npm run validate` on main: something in the data fails the schema once the job's changes are applied. The site keeps its last good copy meanwhile.",
  store: "Check the FRESHNESS KV binding in the Cloudflare dashboard.",
  models: "Pick current Workers AI text models and set AI_MODEL and AI_VERIFY_MODEL in wrangler.jsonc.",
  blocked: "Open the page in a browser, check each claim that cites it in data/catalogue.json, and set its checkedAt to today.",
  unreadable: "Open the page, check the claim by hand and set its checkedAt to today. /api/status shows what the job reads there (`near`); a quote copied from that will let it check the claim itself.",
  unreachable: "Check that the site is up and that the SITE_URL repository variable is right.",
};

async function read(): Promise<Health | string> {
  let last = "no answer";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 20_000));
    try {
      const res = await fetch(new URL("/api/health", site), { headers: { "user-agent": "unbundle-watch" }, signal: AbortSignal.timeout(20_000) });
      if (res.ok) return (await res.json()) as Health;
      last = `HTTP ${res.status}`;
    } catch (e) {
      last = e instanceof Error ? e.message : String(e);
    }
  }
  return last;
}

const health = await read();
const needs =
  typeof health === "string"
    ? [{ code: "unreachable", detail: `${new URL("/api/health", site)} did not answer (${health}).` }]
    : // An older deploy has no list: its `ok` is all there is to go on.
      (health.attention ?? (health.ok ? [] : [{ code: "unreachable", detail: "The site reported a problem without saying what." }]));

const report = needs.length
  ? [
      "The site looks after its own data. This is what it could not do alone:",
      "",
      ...needs.map((n) => `- **${n.detail}** ${WHAT_TO_DO[n.code] ?? ""}`.trimEnd()),
      "",
      `Details: ${new URL("/status", site)}. This issue closes itself when the list is empty.`,
    ].join("\n")
  : "Nothing needs a person.";

console.log(report);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `ok=${needs.length === 0}\n`);
if (process.env.HEALTH_REPORT) writeFileSync(process.env.HEALTH_REPORT, `${report}\n`);
