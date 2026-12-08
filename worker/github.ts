/**
 * Optional: open one GitHub issue for a page whose quotes the refresh job
 * could not repair on its own. Needs the GITHUB_TOKEN secret; without it the
 * same information is on /status.
 */
export async function openReviewIssue(
  token: string,
  repo: string,
  url: string,
  missing: string[],
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  const body = [
    `The refresh job could not find these quotes on ${url}, and Workers AI found no replacement wording that the page proves.`,
    "",
    ...missing.map((m) => `- ${m}`),
    "",
    "Claims that stay missing for 14 days are taken down from the live site automatically.",
    "Please check the page by hand and update `data/catalogue.json` (quote, `checkedAt`, or remove the claim).",
  ].join("\n");
  const { hostname, pathname } = new URL(url);
  const res = await fetcher(`https://api.github.com/repos/${repo}/issues`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "user-agent": "unbundle-freshness",
      "content-type": "application/json",
    },
    body: JSON.stringify({ title: `Needs review: ${hostname}${pathname}`, body, labels: ["needs-review", "catalogue"] }),
  });
  return res.ok;
}
