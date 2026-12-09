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
  near?: Record<string, string>;
}

interface LogEntry {
  at: string;
  key: string;
  url: string;
  change: "requoted" | "price" | "added" | "retired" | "restored" | "missing" | "blocked" | "suggested" | "invalid" | "disputed" | "moved";
  detail: string;
}

interface StatusResponse {
  generatedAt: string;
  catalogueUpdatedAt: string;
  /** "bundled" means the copy in git is being served, without the refresh job's corrections. */
  serving?: "live" | "bundled";
  servingWhy?: string;
  model: string;
  reviewer?: string;
  /** What a person has to do. Empty means nothing. */
  attention?: { code: string; detail: string }[];
  ai: { day: string; calls: number; limit: number };
  sources: SourceStatus[];
  log: LogEntry[];
  metrics: { week: Record<string, number>; eightWeeks: Record<string, number> } | null;
}

const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : "No data yet");

function Metrics({ m, fresh }: { m: StatusResponse["metrics"]; fresh: string }) {
  const row = (c: Record<string, number> | undefined, f: (c: Record<string, number>) => string) => (c ? f(c) : "No data yet");
  const rate = (name: string) => (c: Record<string, number>) => pct(c[name] ?? 0, c.session ?? 0);
  const lcp = (c: Record<string, number>) => pct(c["lcp-good"] ?? 0, (c["lcp-good"] ?? 0) + (c["lcp-poor"] ?? 0));
  const rows: [string, string, string, string][] = [
    ["Visits", row(m?.week, (c) => String(c.session ?? 0)), row(m?.eightWeeks, (c) => String(c.session ?? 0)), ""],
    ["Select at least one plan", row(m?.week, rate("selected")), row(m?.eightWeeks, rate("selected")), "60%"],
    ["See at least one double", row(m?.week, rate("overlap")), row(m?.eightWeeks, rate("overlap")), "35%"],
    ["Arrive from a shared link", row(m?.week, rate("shared")), row(m?.eightWeeks, rate("shared")), "10%"],
    ["Largest paint under 2.0 s", row(m?.week, lcp), row(m?.eightWeeks, lcp), "Most visits"],
    ["Claims checked in 14 days", fresh, fresh, "100%"],
  ];
  return (
    <>
      <h2>How it is used</h2>
      <p className="saving-caption">
        Anonymous daily counts only: no cookies, no identifiers, no IP addresses. Browsers with Global Privacy Control
        or Do Not Track send nothing.
      </p>
      <div className="table-scroll">
        <table className="status-table">
          <thead>
            <tr>
              <th scope="col">Measure</th>
              <th scope="col">Last 7 days</th>
              <th scope="col">Last 8 weeks</th>
              <th scope="col">Target</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, week, all, target]) => (
              <tr key={label}>
                <td>{label}</td>
                <td className="tabular">{week}</td>
                <td className="tabular">{all}</td>
                <td className="tabular">{target}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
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
  invalid: "Not published",
  disputed: "Models disagreed",
  moved: "Page moved",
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
  const claims = [...catalogue.plans, ...catalogue.perks.filter((p) => p.sourceUrl), ...catalogue.edges];
  const recent = claims.filter((x) => x.checkedAt && Date.parse(today) - Date.parse(x.checkedAt) <= 14 * 86_400_000).length;
  const fresh = pct(recent, claims.length);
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
        changes, one model suggests new wording and we keep it only if the page says it word for word and a second
        model, reading the page itself, agrees. A price changes only when both models read the same figure. A claim
        still missing when the page is read again 14 days later is taken down.
      </p>
      {data?.attention && data.attention.length > 0 && (
        <div role="status">
          <h2>Needs a person</h2>
          <ul className="change-log">
            {data.attention.map((a) => (
              <li key={a.detail}>{a.detail}</li>
            ))}
          </ul>
        </div>
      )}
      {data?.serving === "bundled" && (
        <p className="saving-caption" role="status">
          Showing the catalogue as saved in git, without the job's latest corrections: {data.servingWhy}.
        </p>
      )}
      {/* Always one line, so the tables below do not move when the live check arrives. */}
      <p className="saving-caption">
        {data
          ? `${review} pages under review, ${blocked} need a person. Model reads today: ${data.ai.calls} of ${data.ai.limit}.`
          : error
            ? "The live check is unavailable right now, so there is no table to show. Each claim still shows its own date in the app."
            : "Reading the live check…"}
      </p>
      {/* Drawn once the live check answers (or fails), so the rows never re-flow in place. */}
      {data && (
        <>
        <h2>Sources</h2>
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
        </>
      )}
      {data && <Metrics m={data.metrics} fresh={fresh} />}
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
