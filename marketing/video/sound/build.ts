// Builds the launch video's soundtrack, out/Launch.wav, from the same timeline
// as the picture (src/timeline.ts), so every sound lands on its frame.
// Run: npx tsx sound/build.ts (render.mjs runs it before muxing).
//
// The plan, and why, is in sound/RESEARCH.md. In short:
//   0–2.7 s    the question types on silence: soft mechanical keys
//   2.7 s      the pull-back: a short falling whoosh, then a flurry of pops
//   3.3–7.2 s  a reversed-wind build under the doubles; each double rings the "twice" notes
//   7.2 s      the build cuts: a held breath, true silence
//   7.65 s     the band sweeps left to right with the sound; a low hit and the reveal sting
//   9.85 s →   the product: small ticks as rows and chips land, typing in the search
//   15.5 s     the number counts up in ticks and lands on the "twice" chord
//   17.45 s    the address types over a soft closing sting that fades before the loop
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Bus, EASE_IN_OUT, EASE_OUT, SR, bezier, reverb, toWav } from "./dsp";
import { boom, counter, key, pad, plink, pop, roll, tick, whoosh, windRise } from "./kit";
import { B, CAPTIONS, FPS, GLIDE, GLIDE_CURVE, LAUNCH_SECONDS, THINGS, THREAD_DELAY, THREAD_DRAW, TYPED, rnd, typingTimes } from "../src/timeline";
import { columns, includes } from "../src/data";

const here = path.dirname(fileURLToPath(import.meta.url));
const N = Math.round(LAUNCH_SECONDS * SR);
const sec = (frames: number) => frames / FPS;
const glide = bezier(...GLIDE_CURVE);
const panX = (x: number) => Math.max(-0.75, Math.min(0.75, x / 1700));

const sfx = new Bus(N);
const send = new Bus(N); // to the reverb, about 15% wet
const fx = (x: Float32Array, at: number, g: number, pan: number | ((t: number) => number) = 0, wet = 0.15) => {
  sfx.add(x, at, g, pan);
  send.add(x, at, g * wet, pan);
};

/* ───────────── Typing ───────────── */

function typeLine({ text, start, pace }: { text: string; start: number; pace: number }, g: number, seed: number) {
  typingTimes(text, start, 0, pace).forEach((f, i) => fx(key(seed + i * 7, text[i] === " "), sec(f) - 0.008, g, (rnd(i, 9) - 0.5) * 0.2, 0.08));
}
typeLine(TYPED.question, 0.9, 100); // the hook: the keys carry the first two seconds
typeLine(TYPED.search, 0.45, 400);
typeLine(TYPED.address, 0.55, 700);
/** When the closing address has finished typing (seconds). */
const TYPED_END = sec(typingTimes(TYPED.address.text, TYPED.address.start, 0, TYPED.address.pace).at(-1)!);

/* ───────────── The mess ───────────── */

// The pull-back: fast out, soft landing, so the whoosh peaks early and falls in pitch.
fx(whoosh({ dur: 0.75, from: 2200, peak: 1100, to: 260, peakAt: 0.18, seed: 31, body: 0.6 }), B.zoom - 0.03, 0.75, 0, 0.2);

// Cards pop on. The first wave is a flurry, so each is quiet; later arrivals
// are fewer, louder and climb in pitch as they come faster.
THINGS.forEach((t, i) => {
  const late = t.at > B.chaos;
  const pitch = late ? 820 + (t.at - B.chaos) * 160 : 700 + rnd(i, 7) * 500;
  fx(pop(pitch, 50 + i, late ? 0.3 : 0.18), t.at - 0.005, late ? 0.42 : 0.24, panX(t.x));
});

// The build: from full pull-back to the freeze, cut dead at the stop.
fx(windRise(B.stop - B.chaos), B.chaos, 0.5, 0, 0.1);

// The caption pill arrives with a low knock.
fx(pop(240, 77, 0.4), B.netflix - 2 / FPS, 0.45, 0);

// Each double: a soft air move as the camera glides, then the "twice" notes ring
// as the thread reaches each copy, climbing from double to double.
const NOTES: Record<string, number[]> = { netflix: [72, 74, 77], disney: [79, 81], uber: [81, 84] };
let camX = 0;
for (const c of CAPTIONS) {
  const copies = THINGS.filter((t) => t.tags?.[c.tag]);
  const toX = copies.reduce((s, t) => s + t.x, 0) / copies.length;
  const fromX = camX;
  fx(whoosh({ dur: GLIDE, from: 500, peak: 1400, to: 600, peakAt: 0.5, seed: 40 + copies.length }), c.at, 0.22, (u) => panX(fromX + (toX - fromX) * glide(u / GLIDE)) * 1.4);
  camX = toX;
  const at = Math.round(c.at * FPS) + THREAD_DELAY;
  copies.forEach((t, k) => fx(plink(NOTES[c.tag]![k]!), sec(at + (k * THREAD_DRAW) / (copies.length - 1)), 0.5, panX(t.x), 0.25));
}

/* ───────────── The sweep ───────────── */

// The band crosses left to right over 0.6 s; the sound travels with its edge.
fx(whoosh({ dur: 0.7, from: 350, peak: 2600, to: 500, peakAt: 0.5, seed: 61, body: 0.7 }), B.sweep, 0.55, (u) => -0.85 + 1.7 * EASE_IN_OUT(Math.min(1, u / 0.6)), 0.2);
fx(boom(), B.sweep + 0.25, 0.45, 0, 0.2);

/* ───────────── The product ───────────── */

// The sheet rises (drawer curve: quick start, long settle).
fx(whoosh({ dur: 0.6, from: 300, peak: 1700, to: 1100, peakAt: 0.22, seed: 71, body: 0.3 }), B.organise, 0.4, 0, 0.15);

// Organise: each row lands with a tick, columns pitched low to high.
const COLS = columns(5);
(Object.keys(COLS) as (keyof typeof COLS)[]).forEach((col, ci) =>
  COLS[col].forEach((_, ri) => fx(tick(1500 + ci * 450 + ri * 60, 80 + ci * 10 + ri), sec(Math.round((B.organise + 0.45) * FPS) + ci * 3 + ri * 2) + 0.03, 0.3, (ci - 1) * 0.4)),
);

// Understand: the Sky row grows into its card, its perks pop in, and the two it
// pays for twice ring the "twice" notes.
fx(whoosh({ dur: 0.6, from: 500, peak: 1500, to: 700, seed: 81, body: 0.3 }), B.understand + 0.05, 0.3);
includes("sky-ultimate-tv").forEach((_, i) => fx(pop(900 + i * 90, 90 + i, 0.15), sec(Math.round((B.understand + 0.5) * FPS) + i * 2), 0.3, -0.3 + i * 0.15));
fx(plink(81), B.understand + 0.8, 0.45, 0, 0.25);
fx(plink(84), B.understand + 0.8 + 0.07, 0.4, 0, 0.25);

// Filter: the chips arrive row by row, the search types, the misses fall away.
for (let r = 0; r < 13; r++) fx(tick(3200 + r * 40, 120 + r), sec(Math.round((B.filter + 0.05) * FPS) + r) + 0.02, 0.18, 0);
fx(whoosh({ dur: 0.45, from: 1200, peak: 3000, to: 900, seed: 91, body: 0.1 }), B.filter + 0.95, 0.28);
fx(pop(520, 95, 0.4), B.filter + 1.3, 0.45);

/* ───────────── The number ───────────── */

// £19.97 counts up over 0.6 s on an ease-out, so the ticks start fast and slow down.
fx(pop(380, 97, 0.4), B.impact + 0.15, 0.35);
const roll_ = { at: B.impact + 0.2, dur: 0.6 };
for (let k = 1; k <= 12; k++) {
  // When the eased count passes k/13.
  let lo = 0, hi = 1;
  for (let j = 0; j < 30; j++) {
    const m = (lo + hi) / 2;
    if (EASE_OUT(m) < k / 13) lo = m;
    else hi = m;
  }
  fx(counter(k), roll_.at + lo * roll_.dur, 0.3, 0);
}
// It lands on the "twice" notes, together: F major 7.
[77, 81, 84, 88].forEach((n, k) => fx(plink(n, 1.4), roll_.at + 0.42 + k * 0.012, 0.32, (k - 1.5) * 0.2, 0.35));

/* ───────────── Stings ───────────── */

// No music bed: music appears only where the story turns, as short stings in the
// "twice" voice with a soft pad underneath, each gone before the next beat.

// The reveal: as unbundle lands, an upward roll of F major 9 over the low hit;
// the pad holds under the tagline and has faded before the product rises.
fx(roll([65, 69, 72, 76, 79], 0.04, 1.3), B.sweep + 0.25, 0.35, 0, 0.35);
fx(pad([53, 57, 60, 64, 67], B.organise - (B.sweep + 0.25) - 0.9, 0.35, 0.7), B.sweep + 0.25, 1, 0, 0.3);

// The number: a short pad tail under the "twice" chord it lands on.
fx(pad([53, 57, 60, 64], 0.6, 0.15, 0.7), roll_.at + 0.42, 0.8, 0, 0.3);

// The end: a soft B♭ major 9 under the address, resolving and fading out before
// the loop returns to the question typing on silence.
fx(pad([58, 62, 65, 69, 72], LAUNCH_SECONDS - TYPED_END - 1.2, 0.4, 0.9), TYPED_END, 0.9, 0, 0.3);
fx(roll([70, 74, 77, 81], 0.05, 1.4), TYPED_END + 0.05, 0.3, 0, 0.4);

/* ───────────── The mix ───────────── */

// The reverb runs over the loop twice too, so tails from the end ring into the start.
const [rl2, rr2] = reverb(Float32Array.from([...send.L, ...send.L]), Float32Array.from([...send.R, ...send.R]));
const rl = rl2.slice(N);
const rr = rr2.slice(N);
const L = new Float32Array(N);
const R = new Float32Array(N);
for (let i = 0; i < N; i++) {
  L[i] = sfx.L[i]! + rl[i]!;
  R[i] = sfx.R[i]! + rr[i]!;
}
// A gentle ceiling; render.mjs sets the final loudness.
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]!), Math.abs(R[i]!));
const norm = 0.9 / peak;
for (let i = 0; i < N; i++) {
  L[i] = Math.tanh(L[i]! * norm * 1.2) / Math.tanh(1.2);
  R[i] = Math.tanh(R[i]! * norm * 1.2) / Math.tanh(1.2);
}

const out = path.join(here, "..", "out", "Launch.wav");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, toWav(L, R));
console.log(`wrote ${path.relative(process.cwd(), out)} (${LAUNCH_SECONDS} s)`);
