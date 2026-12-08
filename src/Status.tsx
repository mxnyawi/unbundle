import { useEffect, useState } from "react";
import { catalogue } from "./lib/catalogue";
import { checkedAgo, todayISO } from "./lib/money";

interface SourceStatus {
  url: string;
  state: "ok" | "review" | "blocked" | "unchecked";
  lastFetchedAt: string | null;
  lastOkAt: string | null;
  failures: number;
  reason: string | null;
  claims: number;
  missing: string[];
}

interface LogEntry {
  at: string;
  key: string;
  url: string;
  change: "requoted" | "price" | "added" | "retired" | "restored" | "missing" | "blocked" | "suggested";
  detail: string;
}

interface StatusResponse {
  generatedAt: string;
  catalogueUpdatedAt: string;
  model: string;
  ai: { day: string; calls: number; limit: number };
  sources: SourceStatus[];
  log: LogEntry[];
}

const LABEL: Record<SourceStatus["state"], [string, string]> = {
  ok: ["Matches", "status-ok"],
  review: ["Wording changed, under review", "status-review"],
  blocked: ["Refuses automated reads", "status-manual"],
  unchecked: ["Not read yet", "status-manual"],
};

const CHANGE: Record<LogEntry["change"], string> = {
  requoted: "New wording",
  price: "Price changed",
  added: "Perk added",
  retired: "Taken down",
  restored: "Back on the page",
  missing: "Quote missing",
  blocked: "Needs a person",
  suggested: "Possible new perk",
};

const shortUrl = (url: string) => {
  try {
    const u = new URL(url);
    return `${u.hostname.replace(/^www\./, "")}${u.pathname.length > 1 ? u.pathname.slice(0, 48) : ""}`;
  } catch {
    return url;
  }
};

/** /status: every source page, when the refresh job last read it, and what it changed. */
export function Status() {
  const [data, setData] = useState<StatusResponse | null>(null);
  const [error, setError] = useState(false);
  const today = todayISO();
  const ago = (iso: string) => checkedAgo(iso, today).replace(/^checked /, "");

  useEffect(() => {
    fetch("/api/status")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: StatusResponse) => setData(d))
      .catch(() => setError(true));
  }, []);

  const sources = data?.sources ?? [...new Set(catalogue.edges.map((e) => e.sourceUrl))].map((url) => ({
    url,
    state: "unchecked" as const,
    lastFetchedAt: null,
    lastOkAt: null,
    failures: 0,
    reason: null,
    claims: 0,
    missing: [],
  }));
  const blocked = sources.filter((s) => s.state === "blocked").length;
  const review = sources.filter((s) => s.state === "review").length;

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
        {catalogue.edges.length} perk links from {sources.length} source pages, last updated {ago(catalogue.updatedAt)}.
        A job re-reads every page several times a day. A quote still on its page confirms the claim. When wording
        changes, Workers AI suggests new wording, and we keep it only if the page says it word for word. A claim
        missing for 14 days is taken down.
      </p>
      {data && (
        <p className="saving-caption">
          {review} pages under review, {blocked} need a person. Model reads today: {data.ai.calls} of {data.ai.limit}.
        </p>
      )}
      {error && <p className="empty-note">The live check is unavailable right now. Dates below come from the catalogue.</p>}
      <div className="table-scroll">
        <table className="status-table">
          <thead>
            <tr>
              <th scope="col">Source</th>
              <th scope="col">Last read</th>
              <th scope="col">State</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((s) => {
              const [label, cls] = LABEL[s.state];
              return (
                <tr key={s.url}>
                  <td>
                    <a href={s.url} target="_blank" rel="noopener noreferrer">
                      {shortUrl(s.url)}
                    </a>
                  </td>
                  <td className="tabular">{s.lastOkAt ? ago(s.lastOkAt.slice(0, 10)).replace(/^./, (c) => c.toUpperCase()) : "Not yet"}</td>
                  <td className={cls} title={s.reason ?? undefined}>
                    {label}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {data && data.log.length > 0 && (
        <>
          <h2>Recent changes</h2>
          <ul className="change-log">
            {data.log.slice(0, 40).map((l, i) => (
              <li key={`${l.at}-${l.key}-${i}`}>
                <span className="tabular">{l.at.slice(0, 10)}</span> <strong>{CHANGE[l.change]}</strong>{" "}
                <code>{l.key.startsWith("http") ? shortUrl(l.key) : l.key}</code> {l.detail}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
