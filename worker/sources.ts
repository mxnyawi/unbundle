/**
 * Daily freshness check. For every source page in the catalogue:
 *  1. fetch it politely (one request, identifying user agent, no retries around blocks);
 *  2. reduce it to visible text and fingerprint it;
 *  3. look for each quoted sentence that the catalogue says the page contains.
 * A missing quote is the signal that matters: it means the perk may have
 * changed. A changed fingerprint alone is noted but is not a review trigger,
 * because pages change for many harmless reasons.
 */
import type { Catalogue } from "../data/schema";

export type SourceState = "ok" | "changed" | "quote-missing" | "unreachable" | "unchecked";

export interface SourceRecord {
  url: string;
  state: SourceState;
  fingerprint: string | null;
  lastFetchedAt: string | null;
  failures: number;
  missingQuotes: string[];
  issueOpened?: boolean;
}

export interface Source {
  url: string;
  quotes: string[];
}

export const USER_AGENT = "unbundle-freshness/1.0 (+https://github.com/mxnyawi/unbundle)";
/** After this many failed fetches a source is marked for a person to check. */
export const MAX_FAILURES = 3;

export function sourcesOf(catalogue: Catalogue): Source[] {
  const map = new Map<string, Set<string>>();
  const add = (url: string | null | undefined, quote?: string) => {
    if (!url) return;
    const set = map.get(url) ?? new Set<string>();
    if (quote) set.add(quote);
    map.set(url, set);
  };
  for (const e of catalogue.edges) add(e.sourceUrl, e.quote);
  for (const p of catalogue.plans) add(p.sourceUrl, p.quote);
  for (const p of catalogue.perks) add(p.sourceUrl, p.quote);
  return [...map.entries()]
    .map(([url, quotes]) => ({ url, quotes: [...quotes] }))
    .sort((a, b) => a.url.localeCompare(b.url));
}

/** Visible text of an HTML page, lowercased with whitespace and quotes normalised. */
export function pageText(html: string): string {
  return normalise(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&pound;/g, "£")
      .replace(/&#163;/g, "£")
      .replace(/&#39;|&rsquo;|&lsquo;/g, "'")
      .replace(/&quot;|&ldquo;|&rdquo;/g, '"'),
  );
}

export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”″]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A quote may be stitched from fragments with "..." or "…" between them; each
 * fragment of 8+ characters must appear on the page.
 */
export function quotesMissing(text: string, quotes: string[]): string[] {
  return quotes.filter((q) =>
    normalise(q)
      .split(/\.{3}|\u2026/)
      .map((f) => f.trim())
      .filter((f) => f.length >= 8)
      .some((f) => !text.includes(f)),
  );
}

export async function fingerprint(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function checkSource(
  source: Source,
  previous: SourceRecord | null,
  now: string,
  fetcher: typeof fetch = fetch,
): Promise<SourceRecord> {
  const base: SourceRecord = previous ?? {
    url: source.url,
    state: "unchecked",
    fingerprint: null,
    lastFetchedAt: null,
    failures: 0,
    missingQuotes: [],
  };
  let res: Response;
  try {
    res = await fetcher(source.url, {
      headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml" },
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return failed(base, now);
  }
  if (!res.ok) return failed(base, now);
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("html") && !type.includes("text")) {
    // PDFs and other binaries: we can't read the words, so a person checks them.
    return { ...base, state: "unreachable", lastFetchedAt: now, failures: MAX_FAILURES };
  }
  const text = pageText(await res.text());
  const fp = await fingerprint(text);
  const missing = quotesMissing(text, source.quotes);
  const state: SourceState =
    missing.length > 0 ? "quote-missing" : base.fingerprint && base.fingerprint !== fp ? "changed" : "ok";
  return {
    url: source.url,
    state,
    fingerprint: fp,
    lastFetchedAt: now,
    failures: 0,
    missingQuotes: missing,
    issueOpened: state === "quote-missing" ? base.issueOpened : false,
  };
}

function failed(base: SourceRecord, now: string): SourceRecord {
  const failures = base.failures + 1;
  return {
    ...base,
    lastFetchedAt: now,
    failures,
    state: failures >= MAX_FAILURES ? "unreachable" : base.state,
  };
}
