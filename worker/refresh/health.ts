/**
 * What a person has to look at, if anything. The site looks after itself, so
 * this list is the whole of the owner's job: when it is empty there is
 * nothing to do. A daily check outside the Worker reads it and raises the
 * alarm, because a job that has stopped cannot report itself.
 */
import type { Catalogue } from "../../data/schema";
import { claimKey, edgeId } from "./claims";
import type { RefreshState } from "./state";

export type Attention = {
  code: "stalled" | "unpublished" | "store" | "models" | "blocked" | "unreadable";
  detail: string;
};

/** The job runs every ten minutes; this long without a run means it has stopped. */
export const STALLED_HOURS = 3;
/** The live copy is rebuilt daily; this long without one means it keeps failing. */
export const UNPUBLISHED_DAYS = 2;
/** Model calls failing this many times in a row means the model has gone or changed. */
export const MODEL_FAILURES = 6;
/** A page that refuses the job is checked by a person; this is how long their check lasts. */
export const HAND_CHECK_DAYS = 60;

const DAY = 86_400_000;

export function attention(state: RefreshState, catalogue: Catalogue, served: { from: "live" | "bundled"; why: string }, now: Date): Attention[] {
  const out: Attention[] = [];
  const today = now.toISOString().slice(0, 10);

  const last = state.lastRunAt ? Date.parse(state.lastRunAt) : NaN;
  if (!(now.getTime() - last < STALLED_HOURS * 3_600_000)) {
    out.push({ code: "stalled", detail: state.lastRunAt ? `The refresh job last ran at ${state.lastRunAt}.` : "The refresh job has never run." });
  } else if (!state.publishedDay || Date.parse(today) - Date.parse(state.publishedDay) >= UNPUBLISHED_DAYS * DAY) {
    const why = state.log.find((l) => l.change === "invalid");
    out.push({ code: "unpublished", detail: `The live data was last rebuilt on ${state.publishedDay || "no day yet"}. ${why?.detail ?? ""}`.trim() });
  }
  if (served.from === "bundled" && /could not be read|not a catalogue/.test(served.why)) {
    out.push({ code: "store", detail: `Serving the copy in git because ${served.why}.` });
  }
  if ((state.ai.failed ?? 0) >= MODEL_FAILURES) {
    out.push({ code: "models", detail: `The last ${state.ai.failed} model calls gave no usable answer. A model may have been withdrawn: check AI_MODEL and AI_VERIFY_MODEL.` });
  }

  // Pages that refuse the job: a person's check stands for a while, then is due again.
  const oldest = new Map<string, string>();
  const see = (url: string | null, at: string | null) => {
    if (url && at && (!oldest.has(url) || at < oldest.get(url)!)) oldest.set(url, at);
  };
  for (const p of catalogue.plans) see(p.sourceUrl, p.checkedAt);
  for (const p of catalogue.perks) see(p.sourceUrl, p.checkedAt);
  for (const e of catalogue.edges) see(e.sourceUrl, e.checkedAt);
  for (const [url, s] of Object.entries(state.sources)) {
    const at = oldest.get(url);
    if (s.state !== "blocked" || !at) continue;
    const age = Math.floor((Date.parse(today) - Date.parse(at)) / DAY);
    if (age >= HAND_CHECK_DAYS) out.push({ code: "blocked", detail: `${url} refuses automated reads and was last checked by a person ${age} days ago.` });
  }

  // Quotes the job has never managed to read, on pages it can open. It will
  // not take these down, so a person's check has to stand in, as above.
  const unread = new Map<string, { keys: string[]; at: string }>();
  const never = (key: string, url: string | null, at: string | null) => {
    const c = state.claims[key];
    if (!url || !at || !c?.missingSince || c.confirmedAt || state.sources[url]?.state === "blocked") return;
    const u = unread.get(url) ?? { keys: [], at };
    u.keys.push(key);
    if (at < u.at) u.at = at;
    unread.set(url, u);
  };
  for (const p of catalogue.plans) never(claimKey("plan", p.id), p.sourceUrl, p.checkedAt);
  for (const p of catalogue.perks) never(claimKey("perk", p.id), p.sourceUrl, p.checkedAt);
  for (const e of catalogue.edges) never(claimKey("edge", edgeId(e.from, e.to)), e.sourceUrl, e.checkedAt);
  for (const [url, u] of unread) {
    const age = Math.floor((Date.parse(today) - Date.parse(u.at)) / DAY);
    if (age >= HAND_CHECK_DAYS) out.push({ code: "unreadable", detail: `The job cannot find the quote for ${u.keys.join(", ")} on ${url}, and a person last checked ${age} days ago.` });
  }
  return out;
}

/** Counts worth seeing, none of which needs anyone to act. */
export function notes(state: RefreshState, now: Date) {
  const week = new Date(now.getTime() - 7 * DAY).toISOString();
  const sources = Object.values(state.sources);
  return {
    blocked: sources.filter((s) => s.state === "blocked").length,
    underReview: sources.filter((s) => s.state === "review").length,
    neverRead: Object.values(state.claims).filter((c) => c.missingSince && !c.confirmedAt).length,
    disputedThisWeek: state.log.filter((l) => l.change === "disputed" && l.at >= week).length,
    changedThisWeek: state.log.filter((l) => ["requoted", "price", "added", "retired", "moved"].includes(l.change) && l.at >= week).length,
  };
}
