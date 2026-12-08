// The launch video's timeline: every beat, card and typed line, in seconds.
// The picture (Launch.tsx) and the sound (sound/build.ts) both read it, so
// they can't drift apart. Pure: no Remotion, no browser.
import { PLAN_PRICES, PRICES, pounds } from "./facts";

export const LAUNCH_SECONDS = 20.5;
export const LOOP = 0.4;
export const FPS = 30;

// Beats, in seconds. Deliberately uneven: a slow open, an accelerating middle,
// one held breath, then three short demonstrations of different lengths.
export const B = {
  zoom: 2.7, // a snap pull-back
  chaos: 3.3, // fully pulled back; the camera creeps in as the mess grows
  netflix: 4.4, // the camera glides double to double, each stop shorter than the last
  disney: 5.45,
  uber: 6.35,
  stop: 7.2, // everything freezes: the held breath
  sweep: 7.65, // unbundle sweeps across
  tagline: 8.4,
  organise: 9.85,
  understand: 11.3,
  filter: 13.4,
  impact: 15.3, // what the doubles add up to: the longest still hold
  end: 17.45,
};
/** How long the camera takes to travel to the next double. */
export const GLIDE = 0.65;
/** The glide's curve: a soft ease-in-out, so its fastest frames don't jump at 30 fps. */
export const GLIDE_CURVE = [0.45, 0, 0.25, 1] as const;
/** Frames after a double's start that its thread begins to draw, and how many frames it takes. */
export const THREAD_DELAY = 7;
export const THREAD_DRAW = 12;

/** Deterministic noise in [0, 1). */
export const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** When each character of `text` appears: an uneven, human rhythm, a beat longer after spaces. */
export function typingTimes(text: string, start: number, pre: number, pace: number) {
  const times: number[] = [];
  let t = start;
  for (let i = 0; i < text.length; i++) {
    if (i < pre) {
      times.push(-1e6);
      continue;
    }
    t += (1.3 + rnd(i, 1) * 1.7 + (text[i - 1] === " " ? 1.5 : 0)) * pace;
    times.push(t);
  }
  return times;
}

/** The three typed lines: what they say, and when and how fast they type (frames). */
export const TYPED = {
  question: { text: "What are you paying for twice?", start: 4, pace: 0.85 },
  search: { text: "Netflix", start: Math.round((B.filter + 0.35) * FPS), pace: 1 },
  address: { text: "unbundle.uk", start: Math.round((B.end + 0.15) * FPS), pace: 1 },
};

export type Kind = "statement" | "toast" | "plan" | "price" | "calendar" | "email";
export type Thing = {
  kind: Kind;
  x: number;
  y: number;
  title: string;
  body?: string;
  pence?: number;
  group?: "tv" | "bank" | "phone";
  /** Which double this belongs to, and what it says when picked out. */
  tags?: Partial<Record<Double, string>>;
  at: number; // seconds
};
export type Double = "netflix" | "disney" | "uber";

// World coordinates, centred on the question. The doubles stay clear of the
// bottom band, where the captions sit. The camera ends at 0.55 scale,
// so the visible world is about ±1745 × ±980.
export const THINGS: Thing[] = [
  // The doubles, spread across the frame so the lines between them cross it.
  { kind: "statement", x: -1180, y: -640, title: "Netflix.com", pence: PRICES.netflix, tags: { netflix: "Paid direct" }, at: 2.7 },
  { kind: "plan", x: 1180, y: -650, title: "EE All Rounder", pence: PLAN_PRICES["ee-all-rounder"], group: "phone", tags: { netflix: "Netflix, your EE extra" }, at: 2.7 },
  { kind: "plan", x: -160, y: 350, title: "Sky Ultimate TV", pence: PLAN_PRICES["sky-ultimate-tv"], group: "tv", tags: { netflix: "Includes Netflix", disney: "Includes Disney+" }, at: 2.9 },
  { kind: "toast", x: 1220, y: 360, title: "Disney+", body: `Renews tomorrow, ${pounds(PRICES["disney-plus"])}`, tags: { disney: "Paid direct" }, at: 2.95 },
  { kind: "toast", x: -1260, y: 330, title: "Uber One", body: `Renews in 3 days, ${pounds(PRICES["uber-one"])}`, tags: { uber: "Paid direct" }, at: 3.0 },
  { kind: "plan", x: 760, y: -280, title: "Monzo Max", pence: PLAN_PRICES["monzo-max"], group: "bank", tags: { uber: "Includes Uber One" }, at: 2.85 },
  // The rest of the noise.
  { kind: "price", x: -620, y: -400, title: "Amazon Prime", pence: PRICES["amazon-prime"], at: 2.85 },
  { kind: "calendar", x: 420, y: -620, title: "14", body: "Audible renews", at: 2.8 },
  { kind: "statement", x: -820, y: 560, title: "Apple.com/bill", pence: PRICES["apple-one"], at: 3.0 },
  { kind: "toast", x: -1420, y: -60, title: "Paramount+", body: "Free trial ends today", at: 2.7 },
  { kind: "price", x: 1480, y: -60, title: "Game Pass Ultimate", pence: PRICES["xbox-game-pass-ultimate"], at: 2.75 },
  { kind: "email", x: 520, y: 560, title: "Tesco Clubcard Plus", body: "Your monthly statement", at: 3.05 },
  { kind: "calendar", x: -360, y: -760, title: "28", body: "Calm Premium renews", at: 2.7 },
  { kind: "statement", x: 900, y: 790, title: "Apple TV", pence: PRICES["apple-tv-plus"], at: 2.8 },
  { kind: "toast", x: 60, y: -480, title: "NOW Entertainment", body: "Payment taken", at: 3.0 },
  { kind: "price", x: -1000, y: -240, title: "Apple Music", pence: PRICES["apple-music"], at: 2.9 },
  { kind: "plan", x: -1380, y: 740, title: "EE Full Works", pence: PLAN_PRICES["ee-full-works"], group: "phone", at: 2.7 },
  { kind: "calendar", x: 1500, y: 700, title: "3", body: "The Times renews", at: 2.8 },
  { kind: "email", x: -760, y: 250, title: "HBO Max", body: "Your plan is changing", at: 3.05 },
  { kind: "toast", x: 560, y: 270, title: "YouTube Premium Lite", body: "Renewed", at: 3.0 },
  // Arriving faster and faster while the doubles are picked out.
  { kind: "toast", x: -980, y: -520, title: "Audible", body: "Your credit expires soon", at: 3.8 },
  { kind: "calendar", x: 1000, y: -470, title: "19", body: "Deliveroo Plus renews", at: 4.25 },
  { kind: "email", x: -200, y: -300, title: "TNT Sports", body: "Payment due", at: 4.6 },
  { kind: "toast", x: 1300, y: 120, title: "hayu", body: "Renews tomorrow", at: 4.9 },
  { kind: "email", x: -1200, y: 120, title: "discovery+", body: "Your free trial is ending", at: 5.15 },
  { kind: "calendar", x: -700, y: 820, title: "22", body: "EA Play renews", at: 5.35 },
  { kind: "toast", x: 380, y: 860, title: "McAfee", body: "Renews in 7 days", at: 5.55 },
  { kind: "email", x: 1150, y: -820, title: "Google AI Pro", body: "Your plan renews soon", at: 5.7 },
  { kind: "toast", x: -1500, y: -400, title: "tastecard", body: "Membership renewed", at: 5.85 },
  { kind: "calendar", x: 230, y: -820, title: "9", body: "Ubisoft+ renews", at: 5.98 },
  { kind: "email", x: 1520, y: -330, title: "Cafeyn", body: "Payment received", at: 6.1 },
];

export const CAPTIONS: { at: number; until: number; tag: Double; text: string; hl: string }[] = [
  { at: B.netflix, until: B.disney, tag: "netflix", text: "Netflix, three times", hl: "three" },
  { at: B.disney, until: B.uber, tag: "disney", text: "Disney+, twice", hl: "twice" },
  { at: B.uber, until: B.stop, tag: "uber", text: "Uber One, twice", hl: "twice" },
];
