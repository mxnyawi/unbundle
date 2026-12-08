// Builds the launch video's soundtrack, out/Launch.wav, from the same timeline
// as the picture (src/timeline.ts), so every sound lands on its frame.
// Run: npx tsx sound/build.ts (render.mjs runs it before muxing).
//
// Only two kinds of sound, by choice: the typing, and the transitions. No
// music, no notes, nothing on the cards themselves. See sound/RESEARCH.md.
//   0–2.2 s    the question types on silence: light keys
//   2.7 s      the pull-back: a short falling whoosh
//   4.4–7.0 s  a soft air move each time the camera glides to the next double
//   7.2 s      the freeze: silence
//   7.65 s     the band sweeps left to right with the sound; a low hit as unbundle lands
//   9.85 s     the sheet rises; 11.3 s Sky's row opens; 13.75 s the search types;
//   14.35 s    the misses fall away; 15.3 s and 17.45 s the scene changes
//   17.6 s     the address types, then silence into the loop
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Bus, EASE_IN_OUT, SR, bezier, reverb, toWav } from "./dsp";
import { boom, key, whoosh } from "./kit";
import { B, CAPTIONS, FPS, GLIDE, GLIDE_CURVE, LAUNCH_SECONDS, THINGS, TYPED, rnd, typingTimes } from "../src/timeline";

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
  typingTimes(text, start, 0, pace).forEach((f, i) => fx(key(seed + i * 7, text[i] === " "), sec(f) - 0.006, g, (rnd(i, 9) - 0.5) * 0.2, 0.06));
}
typeLine(TYPED.question, 0.85, 100);
typeLine(TYPED.search, 0.65, 400);
typeLine(TYPED.address, 0.75, 700);

/* ───────────── Transitions ───────────── */

// The pull-back: fast out, soft landing, so the whoosh peaks early and falls in pitch.
fx(whoosh({ dur: 0.75, from: 2200, peak: 1100, to: 260, peakAt: 0.18, seed: 31, body: 0.6 }), B.zoom - 0.03, 0.75, 0, 0.2);

// Each glide to the next double: a soft air move, panned with the camera.
let camX = 0;
for (const c of CAPTIONS) {
  const copies = THINGS.filter((t) => t.tags?.[c.tag]);
  const toX = copies.reduce((s, t) => s + t.x, 0) / copies.length;
  const fromX = camX;
  fx(whoosh({ dur: GLIDE, from: 500, peak: 1400, to: 600, peakAt: 0.5, seed: 40 + copies.length }), c.at, 0.3, (u) => panX(fromX + (toX - fromX) * glide(u / GLIDE)) * 1.4);
  camX = toX;
}

// The sweep: the band crosses left to right over 0.6 s and the sound travels
// with its edge; a low hit as unbundle lands.
fx(whoosh({ dur: 0.7, from: 350, peak: 2600, to: 500, peakAt: 0.5, seed: 61, body: 0.7 }), B.sweep, 0.55, (u) => -0.85 + 1.7 * EASE_IN_OUT(Math.min(1, u / 0.6)), 0.2);
fx(boom(), B.sweep + 0.25, 0.45, 0, 0.2);

// The sheet rises (drawer curve: quick start, long settle).
fx(whoosh({ dur: 0.6, from: 300, peak: 1700, to: 1100, peakAt: 0.22, seed: 71, body: 0.3 }), B.organise, 0.4, 0, 0.15);

// Understand: Sky's row grows into its card.
fx(whoosh({ dur: 0.6, from: 500, peak: 1500, to: 700, seed: 81, body: 0.3 }), B.understand + 0.05, 0.3);

// Filter: the misses fall away and the matches close up.
fx(whoosh({ dur: 0.45, from: 1200, peak: 3000, to: 900, seed: 91, body: 0.1 }), B.filter + 0.95, 0.28);

// The two scene changes that are crossfades: into the number, and into the end card.
fx(whoosh({ dur: 0.4, from: 700, peak: 1800, to: 900, peakAt: 0.35, seed: 101, body: 0.2 }), B.impact - 0.05, 0.22);
fx(whoosh({ dur: 0.4, from: 700, peak: 1800, to: 900, peakAt: 0.35, seed: 111, body: 0.2 }), B.end - 0.05, 0.22);

/* ───────────── The mix ───────────── */

// The reverb runs over the loop twice, so tails from the end ring into the start.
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
