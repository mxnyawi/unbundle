/**
 * What the refresh job remembers between runs. It lives in one KV value so a
 * run costs one read and at most two writes (this and the live catalogue).
 */
import type { Catalogue, Edge } from "../../data/schema";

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
};

export type ClaimState = {
  /** The quote this record is about. A new quote starts a new record. */
  quote: string | null;
  confirmedAt: string | null;
  /** First day the quote was missing from a page we could read. */
  missingSince: string | null;
  /** Latest day a readable page still lacked the quote. */
  missingSeenAt?: string | null;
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
  at: string;
};

export type LogEntry = {
  at: string;
  key: string;
  url: string;
  change: "requoted" | "price" | "added" | "retired" | "restored" | "missing" | "blocked" | "suggested";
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
  ai: { day: string; calls: number };
  log: LogEntry[];
  /** Day the live catalogue was last rebuilt. Retirement depends on the date, so rebuild daily. */
  publishedDay: string;
  /** basisOf() the bundled catalogue the live one was last built from. */
  basis?: string;
};

export const STATE_KEY = "refresh:v2";
export const LIVE_KEY = "catalogue:v2";
export const LOG_LIMIT = 200;

/** Metadata stored with the live catalogue in KV. */
export type LiveMeta = { basis: string };

/**
 * A fingerprint of a bundled catalogue (FNV-1a over its JSON). A live copy
 * built from other data is stale: a deploy changed the catalogue since.
 */
export function basisOf(c: Catalogue): string {
  const text = JSON.stringify(c);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(16)}-${text.length}`;
}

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
