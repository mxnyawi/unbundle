/**
 * What the refresh job remembers between runs. It lives in one KV value so a
 * run costs one read and at most two writes (this and the live catalogue).
 */
import type { Edge, Perk, Plan } from "../../data/schema";

export type SourceState = {
  state: "ok" | "review" | "blocked";
  lastFetchedAt: string | null;
  lastOkAt: string | null;
  /** Failed fetches in a row. Three means a person has to look. */
  failures: number;
  reason: string | null;
  /** Hash of the page text last time it was read. */
  fingerprint: string | null;
  /** The page version the model last read, so an unchanged page is never sent twice. */
  modelFingerprint: string | null;
  /** When the model last looked for new perks on this page. */
  discoveredAt: string | null;
  issueOpened: boolean;
  /** Where the page now redirects, and on how many reads in a row. */
  movedTo?: string | null;
  movedSeen?: number;
};

export type ClaimState = {
  /** The quote this record is about. A new quote starts a new record. */
  quote: string | null;
  confirmedAt: string | null;
  /** First day the quote was missing from a page we could read. */
  missingSince: string | null;
  /** Latest day a readable page still lacked the quote. */
  missingSeenAt?: string | null;
  /** While missing: what the page says nearest to the claim, as the job read it. */
  near?: string | null;
};

/**
 * A correction to a bundled claim. It only applies while the bundled quote is
 * still `base`: once a person edits the claim in git, their edit wins.
 */
export type OverlayEntry = {
  base: string | null;
  quote: string;
  /** New price in pence, for plan and perk claims whose price changed. */
  pence?: number | null;
  /** New yearly price in pence, for plans whose yearly price changed. */
  penceAnnual?: number | null;
  at: string;
};

export type LogEntry = {
  at: string;
  key: string;
  url: string;
  change: "requoted" | "price" | "added" | "retired" | "restored" | "missing" | "blocked" | "suggested" | "invalid" | "disputed" | "moved";
  detail: string;
};

export type RefreshState = {
  version: 2;
  cursor: number;
  sources: Record<string, SourceState>;
  claims: Record<string, ClaimState>;
  overlay: Record<string, OverlayEntry>;
  /** Inclusions the model found that passed every check. */
  added: Edge[];
  /** Perks and plans the models found that we did not list, both agreed by the reviewer. */
  addedPerks?: Perk[];
  addedPlans?: Plan[];
  /** Source pages that moved within their own site: old address to new. */
  moved?: Record<string, string>;
  /** When the job last ran, so a stalled job can be noticed from outside. */
  lastRunAt?: string;
  /** `failed` counts model calls in a row that gave no usable answer. */
  ai: { day: string; calls: number; failed?: number };
  log: LogEntry[];
  /** Day the live catalogue was last rebuilt. Retirement depends on the date, so rebuild daily. */
  publishedDay: string;
  /** basisOf() the bundled catalogue the live one was last built from. */
  basis?: string;
};

export { basisOf, RULES } from "./basis";

export const STATE_KEY = "refresh:v2";
export const LIVE_KEY = "catalogue:v2";
export const LOG_LIMIT = 200;

/** Metadata stored with the live catalogue in KV. */
export type LiveMeta = { basis: string };

export function emptyState(): RefreshState {
  return { version: 2, cursor: 0, sources: {}, claims: {}, overlay: {}, added: [], ai: { day: "", calls: 0 }, log: [], publishedDay: "" };
}

export function emptySource(): SourceState {
  return {
    state: "ok",
    lastFetchedAt: null,
    lastOkAt: null,
    failures: 0,
    reason: null,
    fingerprint: null,
    modelFingerprint: null,
    discoveredAt: null,
    issueOpened: false,
  };
}

export async function loadState(kv: KVNamespace): Promise<RefreshState> {
  const raw = (await kv.get(STATE_KEY, "json")) as RefreshState | null;
  return raw?.version === 2 ? { ...emptyState(), ...raw } : emptyState();
}

export function log(state: RefreshState, entry: LogEntry) {
  state.log.unshift(entry);
  if (state.log.length > LOG_LIMIT) state.log.length = LOG_LIMIT;
}
