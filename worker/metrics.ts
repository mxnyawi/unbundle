/**
 * Anonymous product metrics: daily counts of events, nothing else. No
 * cookies, no identifiers, no IP addresses, no user agents. The browser
 * sends at most one of each event per page load; this object only adds one
 * to a number for the day.
 */
import { DurableObject } from "cloudflare:workers";

export const EVENTS = ["session", "selected", "overlap", "shared", "lcp-good", "lcp-poor"] as const;
export type MetricEvent = (typeof EVENTS)[number];
export const isEvent = (s: string): s is MetricEvent => (EVENTS as readonly string[]).includes(s);

export class Metrics extends DurableObject {
  constructor(ctx: DurableObjectState, env: never) {
    super(ctx, env);
    ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, name TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, name))",
    );
  }

  async add(day: string, name: MetricEvent): Promise<void> {
    this.ctx.storage.sql.exec(
      "INSERT INTO counts (day, name, n) VALUES (?, ?, 1) ON CONFLICT (day, name) DO UPDATE SET n = n + 1",
      day,
      name,
    );
  }

  async totals(since: string): Promise<Record<string, number>> {
    const out: Record<string, number> = {};
    for (const row of this.ctx.storage.sql.exec<{ name: string; n: number }>(
      "SELECT name, SUM(n) AS n FROM counts WHERE day >= ? GROUP BY name",
      since,
    )) {
      out[row.name] = row.n;
    }
    return out;
  }
}
