// Builds the launch video's soundtrack, out/Launch.wav, from the same timeline
// as the picture (src/timeline.ts), so every sound lands on its frame.
// Run: npx tsx sound/build.ts (render.mjs runs it before muxing).
//
// The plan, and why, is in sound/RESEARCH.md. In short:
//   0–2.7 s    the question types: keys over a lone electric piano chord and vinyl
//   2.7 s      the pull-back: a short falling whoosh, then a flurry of pops; the beat drops in
//   3.3–7.2 s  a reversed-wind build under the doubles; each double rings the "twice" notes
//   7.2 s      the music tape-stops and the build cuts: a held breath, near silence
//   7.65 s     the band sweeps left to right with the sound; a low hit as unbundle lands
//   9.85 s →   the product: small ticks as rows and chips land, typing in the search
//   15.5 s     the number counts up in ticks and lands on the "twice" chord
//   17.45 s    the address types; the drums drop out so the loop returns to the opening
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Bus, EASE_IN_OUT, EASE_OUT, SR, bezier, biquad, circular, db, reverb, toWav } from "./dsp";
import { bass, boom, chord, counter, hat, key, kick, pop, plink, snare, tick, vinyl, whoosh, windRise } from "./kit";
import { B, CAPTIONS, FPS, GLIDE, GLIDE_CURVE, LAUNCH_SECONDS, THINGS, THREAD_DELAY, TYPED, rnd, typingTimes } from "../src/timeline";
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
  copies.forEach((t, k) => fx(plink(NOTES[c.tag]![k]!), sec(at + (k * 16) / (copies.length - 1)), 0.5, panX(t.x), 0.25));
}

/* ───────────── The sweep ───────────── */

// The band crosses left to right over 0.6 s; the sound travels with its edge.
fx(whoosh({ dur: 0.7, from: 350, peak: 2600, to: 500, peakAt: 0.5, seed: 61, body: 0.7 }), B.sweep, 0.7, (u) => -0.85 + 1.7 * EASE_IN_OUT(Math.min(1, u / 0.6)), 0.2);
fx(boom(), B.sweep + 0.25, 0.6, 0, 0.2);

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
const roll = { at: B.impact + 0.2, dur: 0.6 };
for (let k = 1; k <= 12; k++) {
  // When the eased count passes k/13.
  let lo = 0, hi = 1;
  for (let j = 0; j < 30; j++) {
    const m = (lo + hi) / 2;
    if (EASE_OUT(m) < k / 13) lo = m;
    else hi = m;
  }
  fx(counter(k), roll.at + lo * roll.dur, 0.3, 0);
}
// It lands on the "twice" notes, together: F major 7.
[77, 81, 84, 88].forEach((n, k) => fx(plink(n, 1.4), roll.at + 0.42 + k * 0.012, 0.32, (k - 1.5) * 0.2, 0.35));

/* ───────────── The lo-fi band ───────────── */

// 95.24 BPM, chosen so the five bars from the reveal to the end fill exactly
// 12.6 s: the loop point falls on a bar line. Swung sixteenths.
const music = new Bus(N);
const keysBus = new Bus(N);
const SECTION2 = B.sweep + 0.25; // the downbeat lands with the reveal
const BAR = (LAUNCH_SECONDS - SECTION2) / 5;
const BEAT = BAR / 4;
const step = (barStart: number, s: number) => barStart + (s * BEAT) / 4 + (s % 2 === 1 ? BEAT * 0.07 : 0);
const kickTimes: number[] = [];

function drums(barStart: number, until = Infinity) {
  const put = (s: number, x: Float32Array, g: number, pan = 0) => {
    const t = step(barStart, s);
    if (t < until) music.add(x, t, g, pan);
    return t;
  };
  for (const s of [0, 7, 10]) if (put(s, kick(), 0.85) < until) kickTimes.push(step(barStart, s));
  for (const s of [4, 12]) put(s, snare(s + Math.round(barStart * 10)), 0.42, 0.05);
  for (let s = 0; s < 16; s += 2) put(s, hat(s + Math.round(barStart * 100), s === 14), s % 4 === 0 ? 0.16 : 0.1, 0.25);
}
function play(barStart: number, chords: { at: number; notes: number[]; root: number; beats: number }[], seed: number) {
  for (const c of chords) {
    const t = barStart + c.at * BEAT;
    keysBus.add(chord(c.notes, c.beats * BEAT, 0.9, t, seed + c.root), t, 1, 0);
    music.add(bass(c.root, c.beats * BEAT * 0.55), t, 0.5);
    music.add(bass(c.root, BEAT * 0.8), barStart + (c.at + 2.5) * BEAT, 0.35);
  }
}

// Section one: a lone chord under the question, then the beat drops with the pull-back.
keysBus.add(chord([53, 57, 60, 64], B.zoom, 0.75, 0, 1), 0, 1.5); // Dm9
const S1 = [B.zoom, B.zoom + BAR];
play(S1[0]!, [{ at: 0, notes: [62, 65, 69, 72], root: 46, beats: 4 }], 10); // B♭maj9
play(S1[1]!, [{ at: 0, notes: [57, 60, 64, 67], root: 45, beats: 4 }], 20); // Am7
drums(S1[0]!);
drums(S1[1]!, B.stop);

// Section two: five bars from the reveal; the last has no drums, like the opening.
const S2 = [0, 1, 2, 3, 4].map((k) => SECTION2 + k * BAR);
play(S2[0]!, [{ at: 0, notes: [57, 60, 64, 67], root: 41, beats: 4 }], 30); // Fmaj9
play(S2[1]!, [{ at: 0, notes: [55, 59, 62, 64], root: 40, beats: 2 }, { at: 2, notes: [55, 61, 64, 67], root: 45, beats: 2 }], 40); // Em7, A7
play(S2[2]!, [{ at: 0, notes: [53, 57, 60, 64], root: 38, beats: 4 }], 50); // Dm9
play(S2[3]!, [{ at: 0, notes: [57, 58, 62, 65], root: 43, beats: 2 }, { at: 2, notes: [58, 62, 64, 67], root: 48, beats: 2 }], 60); // Gm9, C9
play(S2[4]!, [{ at: 0, notes: [57, 60, 62, 65], root: 46, beats: 4 }], 70); // B♭maj9, back to the Dm9 that opens the loop
for (const b of S2.slice(0, 4)) drums(b);

// The keys pump gently against the kick, as lo-fi does.
for (let i = 0; i < N; i++) {
  const t = i / SR;
  let g = 1;
  for (const k of kickTimes) if (t >= k && t < k + 0.4) g = Math.min(g, 1 - 0.35 * Math.exp(-(t - k) / 0.12));
  music.L[i]! += keysBus.L[i]! * g;
  music.R[i]! += keysBus.R[i]! * g;
}
send.addStereo(keysBus.L, keysBus.R, 0.2);

// The bed's tone: roll off the highs, scoop where the effects speak (1.5–3.5 kHz), saturate a touch.
for (const ch of ["L", "R"] as const) {
  const x = circular(music[ch], (y) => biquad(biquad(biquad(y, "lp", 4200, 0.6), "hp", 38), "peak", 2500, 0.9, -3.5));
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i]! * 1.3) / Math.tanh(1.3);
  music[ch] = x;
}

// The held breath: the music slows to a stop over 0.35 s (a tape stop), then
// silence until the reveal.
const tapeFrom = B.stop - 0.35;
for (const ch of ["L", "R"] as const) {
  const src = music[ch].slice();
  const a = Math.round(tapeFrom * SR);
  const b = Math.round(B.stop * SR);
  let pos = a;
  for (let i = a; i < b; i++) {
    const u = (i - a) / (b - a);
    const speed = Math.pow(1 - u, 1.4);
    const k = Math.floor(pos);
    const fr = pos - k;
    music[ch][i] = (src[k]! * (1 - fr) + src[k + 1]! * fr) * (1 - u * u);
    pos += speed;
  }
  for (let i = b; i < Math.round(SECTION2 * SR) - 1; i++) music[ch][i] = 0;
}

// Vinyl runs under everything, freeze included, so the silence is a room, not dead air.
music.add(vinyl(LAUNCH_SECONDS), 0, 0.9, 0);

/* ───────────── The mix ───────────── */

// Duck the music under each effect: fast attack, ~300 ms release, up to about 5 dB.
const atk = Math.exp(-1 / (0.005 * SR));
const rel = Math.exp(-1 / (0.3 * SR));
let e = 0;
const duck = new Float32Array(N);
for (let pass = 0; pass < 2; pass++)
  for (let i = 0; i < N; i++) {
    const x = Math.max(Math.abs(sfx.L[i]!), Math.abs(sfx.R[i]!));
    e = x > e ? atk * e + (1 - atk) * x : rel * e + (1 - rel) * x;
    duck[i] = 1 - 0.45 * Math.min(1, e / 0.25);
  }

// The reverb runs over the loop twice too, so tails from the end ring into the start.
const [rl2, rr2] = reverb(Float32Array.from([...send.L, ...send.L]), Float32Array.from([...send.R, ...send.R]));
const rl = rl2.slice(N);
const rr = rr2.slice(N);
const MUSIC = db(-9); // the bed sits under the effects
const L = new Float32Array(N);
const R = new Float32Array(N);
for (let i = 0; i < N; i++) {
  L[i] = sfx.L[i]! + music.L[i]! * MUSIC * duck[i]! + rl[i]!;
  R[i] = sfx.R[i]! + music.R[i]! * MUSIC * duck[i]! + rr[i]!;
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
