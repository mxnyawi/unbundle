/**
 * One run of the refresh job. Each run reads a couple of source pages, so
 * every page is re-read several times a day without leaving the free plan:
 *
 * 1. Fetch the page once, honestly. Three failures in a row and the page is
 *    left for a person; we never try to get round a refusal.
 * 2. Check every claim that cites it. A quote still on the page confirms the
 *    claim today.
 * 3. If a quote has gone, ask Workers AI for the new wording, and keep its
 *    answer only if the page proves it (see ai.ts).
 * 4. Now and then, ask it for perks the page includes that we do not list.
 * 5. Rebuild the live catalogue, validate it, and store it for the site.
 */
import { ownSiteCheck, type Catalogue } from "../../data/schema";
import { accept, askModel, DEFAULT_DAILY_CALLS, DEFAULT_MODEL, type Ask, type TextModel } from "./ai";
import { claimKey, claimsByUrl, claimsOf, edgeId, judge, type Claim } from "./claims";
import { fetchSourceText, type ToMarkdown } from "./fetch";
import { openReviewIssue } from "../github";
import { applyOverlay, finalise, retiredKeys } from "./live";
import { basisOf, emptySource, LIVE_KEY, loadState, log, STATE_KEY, type LiveMeta, type RefreshState } from "./state";
import { fingerprint, loose } from "./text";

export const MAX_FAILURES = 3;
/** How long a page that refused three times is left alone before one more try. */
export const BLOCKED_RETRY_HOURS = 24;
/** Look for new perks on a page at most this often. */
export const DISCOVER_EVERY_DAYS = 7;

export interface RefreshEnv {
  FRESHNESS: KVNamespace;
  AI?: TextModel & ToMarkdown;
  AI_MODEL?: string;
  AI_DAILY_CALLS?: string;
  /** Source pages read per run. */
  SOURCE_BATCH?: string;
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
}

const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

export async function runRefresh(env: RefreshEnv, bundled: Catalogue, now = new Date(), fetcher: typeof fetch = fetch) {
  const today = now.toISOString().slice(0, 10);
  const stamp = now.toISOString();
  const state = await loadState(env.FRESHNESS);
  if (state.ai.day !== today) state.ai = { day: today, calls: 0 };
  pruneOverlay(state, bundled);

  const effective = applyOverlay(bundled, state);
  const sources = [...claimsByUrl(claimsOf(effective))];
  const batch = Math.max(1, Math.min(sources.length, Number(env.SOURCE_BATCH ?? 2)));
  const start = state.cursor % Math.max(1, sources.length);
  const slice = Array.from({ length: batch }, (_, i) => sources[(start + i) % sources.length]!);

  const before = JSON.stringify([state.claims, state.overlay, state.added]);
  for (const [url, claims] of slice) {
    await refreshSource(env, state, bundled, effective, url, claims, today, stamp, fetcher);
  }
  state.cursor = (start + slice.length) % Math.max(1, sources.length);

  // Forget pages and claims the catalogue no longer has.
  const live = new Set(sources.map(([url]) => url));
  for (const url of Object.keys(state.sources)) if (!live.has(url)) delete state.sources[url];
  const keys = new Set(sources.flatMap(([, cs]) => cs.map((c) => c.key)));
  for (const key of Object.keys(state.claims)) if (!keys.has(key)) delete state.claims[key];

  // Rebuilding and validating the catalogue is most of a run's CPU time, so
  // only do it when a claim changed, or once a day for date-based retirement.
  // A deploy that changed the bundled data also needs a rebuild, the same day.
  const basis = basisOf(bundled);
  const rebased = state.basis !== basis;
  const dirty = rebased || state.publishedDay !== today || JSON.stringify([state.claims, state.overlay, state.added]) !== before;
  let published = false;
  let valid = true;
  if (dirty) {
    const next = applyOverlay(bundled, state);
    for (const key of retiredKeys(next, state, today)) {
      if (!state.log.some((l) => l.key === key && l.change === "retired")) {
        log(state, { at: stamp, key, url: "", change: "retired", detail: "Not seen on its page for 14 days, so taken down." });
      }
    }
    const catalogue = finalise(next, state, today);
    valid = catalogue !== null;
    if (!catalogue && !state.log.some((l) => l.change === "invalid" && l.at.slice(0, 10) === today)) {
      log(state, { at: stamp, key: "catalogue", url: "", change: "invalid", detail: "The rebuilt catalogue failed validation, so it was not published. The site keeps its last good copy." });
    }
    if (catalogue) {
      state.publishedDay = today;
      const body = JSON.stringify(catalogue);
      if (rebased || (await env.FRESHNESS.get(LIVE_KEY)) !== body) {
        await env.FRESHNESS.put(LIVE_KEY, body, { metadata: { basis } satisfies LiveMeta });
        published = true;
      }
      state.basis = basis;
    }
  }
  await env.FRESHNESS.put(STATE_KEY, JSON.stringify(state));
  return { checked: slice.map(([url]) => url), published, valid, aiCalls: state.ai.calls };
}

/** Drop corrections to claims a person has since edited in git. */
function pruneOverlay(state: RefreshState, bundled: Catalogue) {
  const base = bundledQuotes(bundled);
  for (const [key, entry] of Object.entries(state.overlay)) {
    if (!base.has(key) || base.get(key) !== entry.base) delete state.overlay[key];
  }
}

function bundledQuotes(c: Catalogue): Map<string, string | null> {
  return new Map(claimsOf(c).map((claim) => [claim.key, claim.quote]));
}

async function refreshSource(
  env: RefreshEnv,
  state: RefreshState,
  bundled: Catalogue,
  effective: Catalogue,
  url: string,
  claims: Claim[],
  today: string,
  stamp: string,
  fetcher: typeof fetch,
) {
  const src = (state.sources[url] ??= emptySource());
  // A page that keeps refusing is left for a person. Ask again once a day at
  // most, in case it has opened up; never every cycle.
  if (src.state === "blocked" && src.lastFetchedAt && Date.parse(stamp) - Date.parse(src.lastFetchedAt) < BLOCKED_RETRY_HOURS * 3_600_000) return;
  src.lastFetchedAt = stamp;
  const page = await fetchSourceText(url, env.AI, fetcher);
  if (!page.ok) {
    src.failures++;
    src.reason = page.reason;
    if (src.failures >= MAX_FAILURES && src.state !== "blocked") {
      src.state = "blocked";
      log(state, { at: stamp, key: url, url, change: "blocked", detail: `${page.reason}. Left for a person to check by hand.` });
    }
    return;
  }
  src.failures = 0;
  src.reason = null;
  src.lastOkAt = stamp;

  const text = loose(page.text);
  const print = await fingerprint(text);
  const missing: Claim[] = [];
  for (const claim of claims) {
    const verdict = judge(claim, text);
    let cs = state.claims[claim.key];
    if (!cs || cs.quote !== claim.quote) cs = { quote: claim.quote, confirmedAt: null, missingSince: null };
    if (verdict === "confirmed") {
      if (cs.missingSince) log(state, { at: stamp, key: claim.key, url, change: "restored", detail: "Quote is back on the page." });
      cs.confirmedAt = today;
      cs.missingSince = null;
      cs.missingSeenAt = null;
    } else if (verdict === "missing") {
      if (!cs.missingSince) {
        cs.missingSince = today;
        log(state, { at: stamp, key: claim.key, url, change: "missing", detail: `Quote not on the page: "${(claim.quote ?? "").slice(0, 120)}"` });
      }
      cs.missingSeenAt = today;
      missing.push(claim);
    }
    state.claims[claim.key] = cs;
  }

  // Ask the model only about a page version it has not read.
  const plans = plansOnPage(effective, url);
  const discover = plans.length > 0 && (!src.discoveredAt || days(src.discoveredAt, today) >= DISCOVER_EVERY_DAYS);
  const limit = Number(env.AI_DAILY_CALLS ?? DEFAULT_DAILY_CALLS);
  // Discovery may use half the day's calls; fixing broken quotes comes first.
  const budget = missing.length > 0 ? limit : Math.floor(limit / 2);
  if (env.AI && (missing.length > 0 || discover) && src.modelFingerprint !== print && state.ai.calls < budget) {
    state.ai.calls++;
    src.modelFingerprint = print;
    if (discover) src.discoveredAt = today;
    const ask: Ask = {
      url,
      text: page.text,
      missing,
      plans,
      perks: effective.perks.map((p) => ({ id: p.id, name: p.name })),
      discover,
    };
    const answer = await askModel(env.AI, env.AI_MODEL ?? DEFAULT_MODEL, ask);
    if (answer) {
      const perkName = (id: string) => effective.perks.find((p) => p.id === id)?.name ?? effective.plans.find((p) => p.id === id)?.name;
      const base = bundledQuotes(bundled);
      for (const a of accept(answer, ask, perkName, today)) {
        if (a.kind === "requote") {
          const key = a.claim.key;
          const added = state.added.find((e) => claimKey("edge", edgeId(e.from, e.to)) === key);
          if (added) added.quote = a.quote;
          else state.overlay[key] = { base: base.get(key) ?? null, quote: a.quote, at: today, ...(a.pence !== undefined ? { pence: a.pence } : {}) };
          state.claims[key] = { quote: a.quote, confirmedAt: today, missingSince: null };
          missing.splice(missing.indexOf(a.claim), 1);
          log(state, {
            at: stamp,
            key,
            url,
            change: a.pence !== undefined ? "price" : "requoted",
            detail: a.pence !== undefined ? `Price now ${a.pence}p: "${a.quote.slice(0, 140)}"` : `New wording: "${a.quote.slice(0, 140)}"`,
          });
        } else if (a.kind === "add" && !ownSiteCheck(effective)(a.edge)) {
          // Read on a partner's page, not the provider's: a person decides.
          const detail = `${a.edge.from} may include ${a.edge.to}: "${a.edge.quote.slice(0, 160)}"`;
          if (!state.log.some((l) => l.change === "suggested" && l.detail === detail)) {
            log(state, { at: stamp, key: url, url, change: "suggested", detail });
          }
        } else if (a.kind === "add") {
          const key = claimKey("edge", edgeId(a.edge.from, a.edge.to));
          state.added.push(a.edge);
          state.claims[key] = { quote: a.edge.quote, confirmedAt: today, missingSince: null };
          log(state, { at: stamp, key, url, change: "added", detail: `"${a.edge.quote.slice(0, 160)}"` });
        } else if (a.kind === "suggest") {
          if (!state.log.some((l) => l.change === "suggested" && l.detail === a.detail)) {
            log(state, { at: stamp, key: url, url, change: "suggested", detail: a.detail });
          }
        } else {
          log(state, { at: stamp, key: a.claim.key, url, change: "missing", detail: a.detail });
        }
      }
    }
  }
  src.fingerprint = print;

  if (missing.length === 0) {
    src.state = "ok";
    src.issueOpened = false;
    return;
  }
  src.state = "review";
  if (!src.issueOpened && env.GITHUB_TOKEN && env.GITHUB_REPO) {
    src.issueOpened = await openReviewIssue(
      env.GITHUB_TOKEN,
      env.GITHUB_REPO,
      url,
      missing.map((c) => `${c.key}: "${c.quote ?? ""}"`),
      fetcher,
    ).catch(() => false);
  }
}

function plansOnPage(c: Catalogue, url: string) {
  const ids = new Set([
    ...c.plans.filter((p) => p.sourceUrl === url).map((p) => p.id),
    ...c.edges.filter((e) => e.sourceUrl === url).map((e) => e.from),
  ]);
  return c.plans
    .filter((p) => ids.has(p.id))
    .map((p) => ({ id: p.id, name: p.name, includes: c.edges.filter((e) => e.from === p.id).map((e) => e.to) }));
}
