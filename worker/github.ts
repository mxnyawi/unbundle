import type { SourceRecord } from "./sources";

/** Open one issue per source whose quoted wording disappeared. Needs GITHUB_TOKEN. */
export async function openReviewIssue(
  token: string,
  repo: string,
  record: SourceRecord,
  edges: { from: string; to: string }[],
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  const body = [
    `The daily freshness check could not find the quoted wording on ${record.url}.`,
    "",
    "Missing quotes:",
    ...record.missingQuotes.map((q) => `> ${q}`),
    "",
    "Catalogue entries that cite this page:",
    ...edges.map((e) => `- \`${e.from}\` -> \`${e.to}\``),
    "",
    "Please check the page by hand, update `data/catalogue.json` (quote, `checkedAt`, or remove the edge), and close this issue.",
  ].join("\n");
  const res = await fetcher(`https://api.github.com/repos/${repo}/issues`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "user-agent": "unbundle-freshness",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      title: `Needs review: ${new URL(record.url).hostname}${new URL(record.url).pathname}`,
      body,
      labels: ["needs-review", "catalogue"],
    }),
  });
  return res.ok;
}
