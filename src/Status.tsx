import { useEffect, useState } from "react";
import { catalogue } from "./lib/catalogue";
import { checkedAgo, todayISO } from "./lib/money";

interface SourceStatus {
  url: string;
  state: "ok" | "changed" | "quote-missing" | "unreachable" | "unchecked";
  lastFetchedAt: string | null;
  failures: number;
  missingQuotes: string[];
}

interface StatusResponse {
  generatedAt: string;
  sources: SourceStatus[];
}

const LABEL: Record<SourceStatus["state"], [string, string]> = {
  ok: ["Matches", "status-ok"],
  changed: ["Page changed, needs review", "status-review"],
  "quote-missing": ["Quote not found, needs review", "status-review"],
  unreachable: ["Needs a manual check", "status-manual"],
  unchecked: ["Not checked yet", "status-manual"],
};

/** /status: every source page, when a person last checked it, and what the daily check saw. */
export function Status() {
  const [data, setData] = useState<StatusResponse | null>(null);
  const [error, setError] = useState(false);
  const today = todayISO();

  useEffect(() => {
    fetch("/api/status")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: StatusResponse) => setData(d))
      .catch(() => setError(true));
  }, []);

  const checkedBySource = new Map<string, string>();
  for (const e of catalogue.edges) {
    const prev = checkedBySource.get(e.sourceUrl);
    if (!prev || e.checkedAt < prev) checkedBySource.set(e.sourceUrl, e.checkedAt);
  }
  const stale = catalogue.edges.filter((e) => Date.parse(today) - Date.parse(e.checkedAt) > 14 * 86_400_000).length;

  return (
    <div className="status-page">
      <div className="brand">
        <a className="logo" href="/">
          unbundle
        </a>
        <span className="pill">UK</span>
      </div>
      <h1>Data freshness</h1>
      <p className="saving-caption">
        {catalogue.edges.length} perk links from {checkedBySource.size} source pages. {stale} not checked by a
        person in the last 14 days. A daily job re-reads each page and flags any whose quoted wording has gone.
      </p>
      {error && <p className="empty-note">The live check is unavailable right now. Dates below come from the catalogue.</p>}
      <div className="table-scroll">
        <table className="status-table">
          <thead>
            <tr>
              <th scope="col">Source</th>
              <th scope="col">Checked by a person</th>
              <th scope="col">Daily check</th>
            </tr>
          </thead>
          <tbody>
            {[...checkedBySource.entries()].map(([url, checked]) => {
              const s = data?.sources.find((x) => x.url === url);
              const [label, cls] = LABEL[s?.state ?? "unchecked"];
              return (
                <tr key={url}>
                  <td>
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      {new URL(url).hostname.replace(/^www\./, "")}
                      {new URL(url).pathname.length > 1 ? new URL(url).pathname.slice(0, 48) : ""}
                    </a>
                  </td>
                  <td className="tabular">{checkedAgo(checked, today)}</td>
                  <td className={cls}>{label}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
