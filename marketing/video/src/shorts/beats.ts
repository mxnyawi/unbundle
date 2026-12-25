// The shorts' timelines, in seconds, all counted in beats of each film's music.
// The picture and sound/shorts.ts both read this file, so a cut and its sound
// can't drift apart. Pure: no Remotion, no browser.

/** Render rate and delivered rate: four exposures per delivered frame give real motion blur. */
export const SUB = 240;
export const OUT_FPS = 60;
export const W = 1080;
export const H = 1920;

/* ───────────── 1. Shake it out: 99 BPM ───────────── */
const b1 = 60 / 98.99;
export const SHAKE = {
  beat: b1,
  bank: 4 * b1, // the bank account swings in
  count: 6.75 * b1,
  paid: [9 * b1, 10 * b1, 11 * b1], // what you pay for lands on the beat
  freeze: 12 * b1, // everything stops, and so does the music
  glow: [12.5 * b1, 13 * b1, 13.5 * b1],
  drop: 14 * b1, // the floor goes
  clap: [15 * b1, 16 * b1, 17 * b1],
  sum: 18 * b1,
  year: 20 * b1,
  app: 22 * b1,
  taps: [22.75 * b1, 23.25 * b1, 24.25 * b1, 24.75 * b1, 25.25 * b1],
  scroll: 23.4 * b1,
  end: 27 * b1,
  len: 31 * b1,
};
/** When each thing falls out of its plan. */
export const SKY_OUT = [-0.5, -0.1, 0.35, 0.85, 1.35]; // already spilling on frame 0
export const MONZO_OUT = [0, 0.18, 0.36, 0.54, 0.72, 0.9, 1.08, 1.26].map((d) => 4 * b1 + 0.22 + d);

/* ───────────── 2. Comes with: 130 BPM ───────────── */
const b2 = 60 / 130;
export type Stop = { at: number; text: string; group?: "tv" | "bank" | "phone" };
export const REELS = {
  beat: b2,
  /** The top reel: `at` is when each name lands. */
  plan: [
    { at: -1, text: "A bank account", group: "bank" },
    { at: 4 * b2, text: "Barclays Blue Rewards", group: "bank" },
    { at: 7 * b2, text: "A phone plan", group: "phone" },
    { at: 10 * b2, text: "Three Complete SIM", group: "phone" },
    { at: 12 * b2, text: "Sky Cinema", group: "tv" },
    { at: 14 * b2, text: "Monzo Perks", group: "bank" },
    { at: 16 * b2, text: "Sky Ultimate TV", group: "tv" },
  ] as Stop[],
  /** The bottom reel. */
  perk: [
    { at: 2 * b2, text: "Apple TV" },
    { at: 8 * b2, text: "Paramount+" },
    { at: 12.5 * b2, text: "Disney+" },
    { at: 14.5 * b2, text: "Uber One" },
    { at: 16.5 * b2, text: "Netflix" },
  ] as Stop[],
  pay: 18.5 * b2, // the third reel slams in: you also pay for it
  year: 21 * b2,
  list: 25 * b2, // the site's own list of plans, scrolling like a reel
  end: 32 * b2,
  land: 35 * b2,
  len: 39 * b2,
};

/* ───────────── 3. Sausage roll: 84 BPM ───────────── */
const b3 = 60 / 84;
export const ROLL = {
  beat: b3,
  /** When each thing reaches the middle of the frame. */
  items: [-1, 4 * b3, 7 * b3, 10 * b3, 12 * b3],
  bite: 2 * b3,
  spin: 5 * b3,
  tear: 8.5 * b3,
  back: 14 * b3, // pull back to the whole string
  whole: 15 * b3,
  slurp: 18 * b3, // it all goes back into the card
  page: 18.6 * b3, // the card becomes the site's own page
  tap: 20.5 * b3,
  end: 23 * b3,
  len: 26 * b3,
};
/** How long one pull on the string takes. */
export const PULL = 0.42;
