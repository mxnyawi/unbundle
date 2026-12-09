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
import { accept, askModel, DEFAULT_DAILY_CALLS, DEFAULT_MODEL, type Accepted, type Ask, type TextModel } from "./ai";
import { askReviewer, checksFor, DEFAULT_VERIFY_MODEL, isChange, quoteOf, settle, type Change } from "./verify";
import { claimKey, claimsByUrl, claimsOf, edgeId, judge, type Claim } from "./claims";
import { fetchSourceText, type ToMarkdown } from "./fetch";
import { openReviewIssue } from "../github";
import { applyOverlay, finalise, retiredKeys } from "./live";
import { basisOf, emptySource, LIVE_KEY, loadState, log, STATE_KEY, type LiveMeta, type RefreshState } from "./state";
import { fingerprint, loose, nearest } from "./text";

export const MAX_FAILURES = 3;
/** How long a page that refused three times is left alone before one more try. */
export const BLOCKED_RETRY_HOURS = 24;
/** Look for new perks on a page at most this often. */
export const DISCOVER_EVERY_DAYS = 7;

export interface RefreshEnv {
  FRESHNESS: KVNamespace;
  AI?: TextModel & ToMarkdown;
  AI_MODEL?: string;
  /** The second model, which must agree before any change goes live. */
  AI_VERIFY_MODEL?: string;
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
  if (state.ai.day !== today) state.ai = { day: today, calls: 0, failed: state.ai.failed ?? 0 };
  state.lastRunAt = stamp;
  pruneOverlay(state, bundled);

  const effective = applyOverlay(bundled, state);
  const sources = [...claimsByUrl(claimsOf(effective))];
  const batch = Math.max(1, Math.min(sources.length, Number(env.SOURCE_BATCH ?? 2)));
  const start = state.cursor % Math.max(1, sources.length);
  const slice = Array.from({ length: batch }, (_, i) => sources[(start + i) % sources.length]!);

  const snapshot = () => JSON.stringify([state.claims, state.overlay, state.added, state.addedPerks, state.addedPlans, state.moved]);
  const before = snapshot();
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
  const dirty = rebased || state.publishedDay !== today || snapshot() !== before;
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
  // What the job found is forgotten here once the sync has put it in git.
  const edges = new Set(bundled.edges.map((e) => edgeId(e.from, e.to)));
  const ids = new Set([...bundled.plans.map((p) => p.id), ...bundled.perks.map((p) => p.id)]);
  state.added = state.added.filter((e) => !edges.has(edgeId(e.from, e.to)));
  if (state.addedPlans) state.addedPlans = state.addedPlans.filter((p) => !ids.has(p.id));
  if (state.addedPerks) state.addedPerks = state.addedPerks.filter((p) => !ids.has(p.id));
  if (state.moved) {
    const cited = new Set([...bundled.plans.map((p) => p.sourceUrl), ...bundled.perks.map((p) => p.sourceUrl), ...bundled.edges.map((e) => e.sourceUrl)]);
    for (const from of Object.keys(state.moved)) {
      // Keep a move while git still cites the old address, or something the job added does.
      const usedByAdded = [...state.added, ...(state.addedPlans ?? [])].some((x) => x.sourceUrl === from);
      if (!cited.has(from) && !usedByAdded) delete state.moved[from];
    }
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
      delete cs.near;
    } else if (verdict === "missing") {
      if (!cs.missingSince) {
        cs.missingSince = today;
        log(state, { at: stamp, key: claim.key, url, change: "missing", detail: `Quote not on the page: "${(claim.quote ?? "").slice(0, 120)}"` });
      }
      cs.missingSeenAt = today;
      cs.near = nearest(text, claim.quote ?? "", claim.pence);
      missing.push(claim);
    }
    state.claims[claim.key] = cs;
  }

  // A redirect counts as a move only when the new address still proves every claim.
  noteMove(state, src, url, missing.length === 0 ? page.finalUrl : undefined, stamp);

  // Ask the models only about a page version they have not read.
  const plans = plansOnPage(effective, url);
  const discover = plans.length > 0 && (!src.discoveredAt || days(src.discoveredAt, today) >= DISCOVER_EVERY_DAYS);
  const limit = Number(env.AI_DAILY_CALLS ?? DEFAULT_DAILY_CALLS);
  // Discovery may use half the day's calls; fixing broken quotes comes first.
  // A page needs two calls at least: one to propose and one to check.
  const budget = (missing.length > 0 ? limit : Math.floor(limit / 2)) - 1;
  if (env.AI && (missing.length > 0 || discover) && src.modelFingerprint !== print && state.ai.calls < budget) {
    const ai = env.AI;
    const name = (id: string) => effective.perks.find((p) => p.id === id)?.name ?? effective.plans.find((p) => p.id === id)?.name;
    const ask: Ask = {
      url,
      text: page.text,
      missing,
      plans,
      perks: effective.perks.map((p) => ({ id: p.id, name: p.name })),
      provider: providerOf(effective, plans),
      taken: [...effective.plans.map((p) => p.id), ...effective.perks.map((p) => p.id)],
      discover,
    };
    const call = async <T>(run: () => Promise<T | null>) => {
      state.ai.calls++;
      const got = await run();
      state.ai.failed = got ? 0 : (state.ai.failed ?? 0) + 1;
      return got;
    };

    // Round one: the main model proposes, the page filters, the reviewer checks.
    // Round two, once: what the reviewer rejected goes back with its reasons.
    let finished = false;
    let disputed: { change: Change; reason: string }[] = [];
    for (let round = 0; round < 2; round++) {
      if (round === 1 && (disputed.length === 0 || state.ai.calls >= limit - 1)) break;
      const feedback = disputed.map((d) => ({ id: d.change.id, quote: quoteOf(d.change), reason: d.reason }));
      const answer = await call(() => askModel(ai, env.AI_MODEL ?? DEFAULT_MODEL, round === 0 ? ask : { ...ask, feedback }));
      if (!answer) break;
      const accepted = accept(answer, ask, name, today);
      // In the second round only the rejected items are reconsidered.
      const changes = accepted.filter(isChange).filter((c) => round === 0 || disputed.some((d) => d.change.id === c.id));
      if (round === 0) for (const a of accepted) if (!isChange(a)) note(state, a, url, stamp);
      if (changes.length === 0) {
        // Second time round, the first model withdrew what the reviewer rejected.
        disputed = [];
        finished = true;
        break;
      }
      const review = await call(() => askReviewer(ai, env.AI_VERIFY_MODEL ?? DEFAULT_VERIFY_MODEL, url, page.text, checksFor(changes, (id) => name(id) ?? id)));
      if (!review) break; // no second opinion, no change: try again on the next read
      const settled = settle(changes, review);
      for (const change of settled.agreed) apply(state, bundled, effective, change, missing, url, today, stamp);
      disputed = settled.disputed;
      finished = true;
    }
    for (const d of disputed) {
      const detail = `The two models disagreed, so nothing changed. ${d.reason} "${quoteOf(d.change).slice(0, 120)}"`;
      if (!state.log.some((l) => l.change === "disputed" && l.key === d.change.id && l.detail === detail)) {
        log(state, { at: stamp, key: d.change.id, url, change: "disputed", detail });
      }
    }
    // Only a page both models got through counts as read; a failed call is retried.
    if (finished) {
      src.modelFingerprint = print;
      if (discover) src.discoveredAt = today;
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

/** A suggestion or a "gone" verdict: nothing changes, it is only written down. */
function note(state: RefreshState, a: Accepted, url: string, stamp: string) {
  if (a.kind === "suggest") {
    if (!state.log.some((l) => l.change === "suggested" && l.detail === a.detail)) {
      log(state, { at: stamp, key: url, url, change: "suggested", detail: a.detail });
    }
  } else if (a.kind === "gone") {
    log(state, { at: stamp, key: a.claim.key, url, change: "missing", detail: a.detail });
  }
}

/** Put one change both models agree on into the state the live catalogue is built from. */
function apply(state: RefreshState, bundled: Catalogue, effective: Catalogue, a: Change, missing: Claim[], url: string, today: string, stamp: string) {
  if (a.kind === "requote") {
    const key = a.claim.key;
    const priced = a.pence !== undefined || a.penceAnnual !== undefined;
    const addedEdge = state.added.find((e) => claimKey("edge", edgeId(e.from, e.to)) === key);
    const addedPlan = (state.addedPlans ?? []).find((p) => claimKey("plan", p.id) === key);
    if (addedEdge) addedEdge.quote = a.quote;
    else if (addedPlan) {
      addedPlan.quote = a.quote;
      if (a.pence !== undefined) addedPlan.priceMonthly = a.pence;
      if (a.penceAnnual !== undefined) addedPlan.priceAnnual = a.penceAnnual;
    } else {
      state.overlay[key] = {
        base: bundledQuotes(bundled).get(key) ?? null,
        quote: a.quote,
        at: today,
        ...(a.pence !== undefined ? { pence: a.pence } : {}),
        ...(a.penceAnnual !== undefined ? { penceAnnual: a.penceAnnual } : {}),
      };
    }
    state.claims[key] = { quote: a.quote, confirmedAt: today, missingSince: null };
    const at = missing.indexOf(a.claim);
    if (at >= 0) missing.splice(at, 1);
    const figures = [a.pence !== undefined && `${a.pence}p a month`, a.penceAnnual !== undefined && `${a.penceAnnual}p a year`].filter(Boolean).join(", ");
    log(state, { at: stamp, key, url, change: priced ? "price" : "requoted", detail: priced ? `Price now ${figures}: "${a.quote.slice(0, 140)}"` : `New wording: "${a.quote.slice(0, 140)}"` });
    return;
  }
  if (a.kind === "addPlan") {
    (state.addedPlans ??= []).push({ ...a.plan, cancelUrl: null, featured: false });
    state.claims[claimKey("plan", a.plan.id)] = { quote: a.plan.quote, confirmedAt: today, missingSince: null };
    log(state, { at: stamp, key: a.id, url, change: "added", detail: `New plan ${a.plan.name} at ${a.plan.priceMonthly}p a month: "${a.plan.quote.slice(0, 140)}"` });
    return;
  }
  // An inclusion read on a partner's page, not the provider's: a person decides.
  if (!ownSiteCheck(effective)(a.edge)) {
    note(state, { kind: "suggest", detail: `${a.edge.from} may include ${a.edge.to}: "${a.edge.quote.slice(0, 160)}"` }, url, stamp);
    return;
  }
  if (a.perk) (state.addedPerks ??= []).push({ ...a.perk, directPlanName: null, cancelUrl: null });
  state.added.push(a.edge);
  state.claims[a.id] = { quote: a.edge.quote, confirmedAt: today, missingSince: null };
  const how = a.edge.kind === "included" ? "" : ` (${a.edge.kind === "pickOne" ? "one of a choice" : a.edge.kind === "trial" ? `trial, ${a.edge.duration}` : "new customers only"})`;
  log(state, { at: stamp, key: a.id, url, change: "added", detail: `${a.perk ? `New perk ${a.perk.name}` : "Perk added"}${how}: "${a.edge.quote.slice(0, 150)}"` });
}

/** How many reads in a row must land on the same new address before we move there. */
export const MOVED_AFTER = 3;

/** A page that keeps redirecting to one new address on its own site has moved: read it there. */
function noteMove(state: RefreshState, src: RefreshState["sources"][string], url: string, finalUrl: string | undefined, stamp: string) {
  const strip = (u: string) => u.split("#")[0]!;
  if (!finalUrl || strip(finalUrl) === strip(url) || !finalUrl.startsWith("https://")) {
    src.movedTo = null;
    src.movedSeen = 0;
    return;
  }
  src.movedSeen = src.movedTo === finalUrl ? (src.movedSeen ?? 0) + 1 : 1;
  src.movedTo = finalUrl;
  if (src.movedSeen >= MOVED_AFTER) {
    (state.moved ??= {})[url] = finalUrl;
    log(state, { at: stamp, key: url, url, change: "moved", detail: `Now read at ${finalUrl}` });
  }
}

/** The provider every plan on a page shares, with its plan names; null when the page mixes providers. */
function providerOf(c: Catalogue, plans: { id: string }[]) {
  const ids = new Set(plans.map((p) => c.plans.find((x) => x.id === p.id)?.providerId));
  if (ids.size !== 1) return null;
  const [id] = [...ids];
  if (!id) return null;
  return { id, planNames: c.plans.filter((p) => p.providerId === id).map((p) => p.name) };
}

function plansOnPage(c: Catalogue, url: string) {
  const ids = new Set([
    ...c.plans.filter((p) => p.sourceUrl === url).map((p) => p.id),
    ...c.edges.filter((e) => e.sourceUrl === url).map((e) => e.from),
  ]);
  return c.plans
    .filter((p) => ids.has(p.id))
    .map((p) => {
      const own = c.edges.filter((e) => e.from === p.id);
      const groups = new Map<string, number>();
      for (const e of own) if (e.kind === "pickOne" && e.group) groups.set(e.group, e.picks ?? 1);
      return { id: p.id, name: p.name, includes: own.map((e) => e.to), groups: [...groups].map(([group, picks]) => ({ group, picks })) };
    });
}
