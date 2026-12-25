// The shorts' sound: tsx sound/shorts.ts <shake|comes-with|sausage-roll>
// A CC0 recording (shorts/music.mjs fetches it) under foley made here from
// noise. Every time comes from src/shorts/beats.ts or from the simulation, so
// a hit is heard on the frame it is seen.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PULL, REELS as C, ROLL as R, SHAKE as S, MONZO_OUT, SKY_OUT } from "../src/shorts/beats";
import pile from "../src/shorts/generated/pile.json";
import { TRACKS } from "../shorts/tracks";
import { Bus, SR, biquad, env, gain, hit, mix, noise, reverb, rng, saturate, sine, toWav, type Mono } from "./dsp";
import { boom, whoosh } from "./kit";

const id = process.argv[2] as keyof typeof TRACKS;
const track = TRACKS[id];
if (!track) throw new Error(`no such short: ${id}`);
const LEN = { shake: S.len, "comes-with": C.len, "sausage-roll": R.len }[id];
const N = Math.round(LEN * SR);

/* ───────────── The things you hear ───────────── */

const dry = new Bus(N);
const send = new Bus(N);
function fx(x: Mono, at: number, g: number, pan = 0, wet = 0.08) {
  // The bus wraps past its end; a short should not, so trim instead.
  const start = Math.round(at * SR);
  const from = Math.max(0, -start);
  const y = x.slice(from, Math.max(from, Math.min(x.length, N - start)));
  if (!y.length) return;
  dry.add(y, Math.max(0, at), g, pan);
  if (wet) send.add(y, Math.max(0, at), g * wet, pan);
}
const px = (x: number) => ((x - 540) / 540) * 0.6;

/** A hard plastic tile landing: a click, a short body, no note. Bigger is lower. */
function tile(seed: number, size = 0.5, hard = 1): Mono {
  const r = rng(seed);
  const f = 1500 - size * 850 + r() * 220;
  return mix(
    [env(biquad(noise(0.02, seed), "hp", 2600), hit(0.0003, 0.0022)), 0.5 * hard],
    [env(biquad(noise(0.09, seed + 1), "bp", f, 2.2), hit(0.0006, 0.013 + size * 0.012)), 1.5],
    [env(biquad(noise(0.12, seed + 2), "lp", 420), hit(0.001, 0.022)), 0.9 * size],
  );
}
/** A heavy landing: a tile with weight under it that a phone can still play. */
function thud(seed: number): Mono {
  return mix(
    [tile(seed, 1, 1.2), 0.9],
    [saturate(env(sine(0.3, (t) => 62 + 95 * Math.exp(-t / 0.022)), hit(0.001, 0.06)), 3), 0.55],
    [env(biquad(noise(0.16, seed + 5), "lp", 900), hit(0.001, 0.03)), 0.7],
  );
}
/** One notch of a wheel. */
const notch = (seed: number): Mono => env(biquad(noise(0.02, seed), "bp", 2300 + rng(seed)() * 500, 1.6), hit(0.0004, 0.0035));
/** A finger on glass. */
const tap = (seed: number): Mono => mix([env(biquad(noise(0.03, seed), "bp", 1500, 1.2), hit(0.0006, 0.006)), 1.2], [env(biquad(noise(0.05, seed + 1), "lp", 500), hit(0.001, 0.012)), 0.9]);
const swish = (dur: number, seed: number, peak = 2200, peakAt = 0.45) => whoosh({ dur, from: peak * 0.3, peak, to: peak * 0.4, peakAt, seed, body: 0.25 });

/** A number rolling up: notches that slow down, then it seats. */
function roll(at: number, dur: number, g = 0.5) {
  const n = 16;
  for (let i = 0; i < n; i++) fx(notch(700 + i), at + dur * (1 - Math.pow(1 - i / n, 0.5)), g * (0.5 + (0.5 * i) / n), i % 2 ? 0.12 : -0.12, 0.03);
  fx(tile(750, 0.9), at + dur, g * 1.1);
}

if (id === "shake") {
  // The plans being shaken, then each thing leaving.
  for (const [from, outs] of [[0, SKY_OUT], [S.bank, MONZO_OUT]] as const) for (const [i, o] of outs.entries()) if (o > from - 0.2) fx(swish(0.2, 20 + i + Math.round(from * 10), 1500), o - 0.08, 0.3, i % 2 ? 0.2 : -0.2);
  fx(swish(0.42, 41, 1700, 0.3), S.bank - 0.1, 0.5);
  for (const [i, k] of pile.knocks.entries()) {
    const v = Math.min(1, k.v / 6);
    const heavy = k.paid && k.v > 4;
    fx(heavy ? thud(100 + i) : tile(100 + i * 3, Math.min(1, k.w / 460), 0.6 + v * 0.6), k.t, heavy ? 0.85 : 0.1 + 0.5 * v * v, px(k.x), 0.1);
  }
  S.glow.forEach((t, i) => fx(tap(300 + i), t, 0.75, [-0.3, 0.3, 0][i]!, 0.35));
  fx(swish(0.55, 51, 900, 0.4), S.drop - 0.05, 0.65);
  S.clap.forEach((t, i) => {
    fx(swish(0.24, 60 + i, 2600, 0.85), t - 0.22, 0.35);
    fx(thud(320 + i * 7), t, 0.8, 0, 0.14);
  });
  roll(S.sum, 0.6, 0.55);
  roll(S.year, 0.6, 0.6);
  fx(swish(0.45, 71, 1700, 0.25), S.app - 0.08, 0.5);
  S.taps.forEach((t, i) => fx(tap(400 + i * 3), t, 0.6, 0.1));
  fx(swish(0.4, 81, 1200, 0.4), S.scroll - 0.05, 0.25);
  fx(swish(0.4, 91, 2000, 0.4), S.end - 0.14, 0.4);
  fx(boom(), S.end, 0.35, 0, 0.15);
}

if (id === "comes-with") {
  /** A reel: notches from `from` that slow until it lands with a clunk. */
  const reel = (from: number, at: number, seed: number, pan: number, g = 1, heavy = false) => {
    const d = at - from;
    const n = Math.max(6, Math.round(Math.min(d, 1.4) * 15));
    for (let i = 0; i < n; i++) fx(notch(seed + i), from + d * (1 - Math.pow(1 - i / n, 0.6)), g * 0.3, pan, 0.02);
    fx(heavy ? thud(seed + 50) : tile(seed + 50, 0.8, 1.1), at, g * (heavy ? 0.85 : 0.75), pan, 0.08);
  };
  for (const [i, s] of C.plan.entries()) if (s.at > 0) reel(s.at - 0.4, s.at, 1000 + i * 100, -0.18);
  for (const [i, s] of C.perk.entries()) {
    const last = C.plan.filter((p) => p.at < s.at).at(-1)!;
    reel(i === 0 ? 0 : last.at - 0.4, s.at, 2000 + i * 100, 0.18, 1, i === C.perk.length - 1);
  }
  fx(swish(0.35, 31, 1500, 0.8), C.pay - 0.3, 0.55);
  fx(thud(33), C.pay, 1, 0, 0.12);
  roll(C.year, 0.55, 0.6);
  fx(swish(0.45, 41, 1700, 0.3), C.list - 0.16, 0.55);
  // The list, flung like a reel.
  for (let i = 0; i < 26; i++) fx(notch(3000 + i), C.list + 0.95 + 1.75 * (0.5 - Math.asin(1 - (2 * (i + 0.5)) / 26) / Math.PI), 0.28, 0, 0.02);
  reel(C.end - 0.1, C.end + 0.32, 4000, -0.18, 0.8);
  reel(C.end, C.land, 4100, 0.18, 1, true);
  fx(boom(), C.land, 0.3, 0, 0.15);
}

if (id === "sausage-roll") {
  // Each pull: the string runs through the slot, then the thing pops out.
  R.items.forEach((at, i) => {
    if (i === 0) return;
    fx(swish(PULL + 0.1, 20 + i, 1900, 0.5), at - PULL, 0.55);
    for (let k = 0; k < 9; k++) fx(notch(200 + i * 20 + k), at - PULL + 0.06 + k * 0.03, 0.16, 0, 0);
    fx(tile(300 + i, 0.75), at - PULL * 0.45, 0.6, 0, 0.1);
    fx(tile(340 + i, 0.35, 0.5), at, 0.3);
  });
  // The bite: flaky pastry is a burst of tiny cracks, close together, then fewer.
  const r = rng(77);
  for (let i = 0; i < 46; i++) {
    const t = Math.pow(r(), 1.8) * 0.24;
    fx(env(biquad(noise(0.012, 500 + i), "bp", 2200 + r() * 4200, 1.4), hit(0.0002, 0.001 + r() * 0.003)), R.bite - 0.005 + t, 0.35 + r() * 0.6, r() * 0.5 - 0.1, 0.03);
  }
  fx(env(biquad(noise(0.12, 560), "lp", 800), hit(0.001, 0.03)), R.bite, 0.7);
  fx(swish(0.5, 61, 2600, 0.35), R.spin - 0.04, 0.4);
  // Paper: noise that catches along the tear.
  const teeth = rng(81);
  const rough = Array.from({ length: 60 }, () => 0.25 + teeth() * 0.75);
  fx(gain(env(biquad(biquad(noise(0.24, 82), "hp", 1500), "lp", 7500), (t) => rough[Math.floor(t / 0.004)]! * Math.min(1, t / 0.01) * Math.pow(Math.max(0, 1 - t / 0.24), 0.7)), 0.8), R.tear - 0.02, 0.6, 0.2);
  fx(tap(90), R.items[4]! + 0.72, 0.8, -0.2);
  fx(swish(0.6, 95, 1300, 0.35), R.back - 0.02, 0.55);
  fx(tile(98, 0.9), R.whole, 0.5, 0, 0.12);
  // Back in, last out first.
  for (let i = 0; i < 5; i++) fx(tile(600 + i * 4, 0.8 - i * 0.12), R.slurp + 0.03 + i * 0.055, 0.6 + i * 0.05, 0, 0.06);
  fx(swish(0.36, 99, 2400, 0.7), R.slurp - 0.18, 0.55);
  fx(swish(0.42, 101, 1500, 0.3), R.page - 0.08, 0.5);
  fx(thud(110), R.tap, 0.8, 0.1, 0.1);
  fx(swish(0.4, 111, 2000, 0.4), R.end - 0.14, 0.4);
  fx(boom(), R.end, 0.35, 0, 0.15);
}

/* ───────────── The recording ───────────── */

const file = path.resolve("out", "music", track.file);
if (!fs.existsSync(file)) throw new Error("no recording: run node_modules/.bin/tsx shorts/music.ts first");
const pcm = execFileSync("ffmpeg", ["-v", "error", "-ss", String(track.start), "-t", String(LEN + 0.1), "-i", file, "-f", "f32le", "-ac", "2", "-ar", String(SR), "-"], { maxBuffer: 1 << 28 });
const m = new Float32Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength));
let sum = 0;
for (const v of m) sum += v * v;
const level = track.level / Math.sqrt(sum / m.length);
/** Where the recording plays: always, except where the film holds its breath. */
function playing(t: number) {
  let g = Math.min(1, t / 0.01) * Math.min(1, Math.max(0, (LEN - t) / 0.7));
  if (id === "shake") g *= t < S.freeze ? 1 : t < S.clap[0]! ? Math.max(0, 1 - (t - S.freeze) / 0.012) : 1;
  return g;
}

/* ───────────── The mix ───────────── */

const [wl, wr] = reverb(send.L, send.R, 0.7, 0.45);
const outL = new Float32Array(N), outR = new Float32Array(N);
// The recording steps back a little under each hit, and returns within a beat.
const FOLEY = { shake: 0.88, "comes-with": 0.72, "sausage-roll": 0.75 }[id];
let duck = 0;
const fall = Math.exp(-1 / (0.11 * SR));
for (let i = 0; i < N; i++) {
  const l = dry.L[i]! + wl[i]! * 6, r = dry.R[i]! + wr[i]! * 6;
  duck = Math.max(Math.min(1, Math.max(Math.abs(l), Math.abs(r)) * 1.4), duck * fall);
  const g = level * playing(i / SR) * (1 - 0.42 * duck);
  outL[i] = l * FOLEY + m[i * 2]! * g;
  outR[i] = r * FOLEY + m[i * 2 + 1]! * g;
}


// A soft knee above -6 dBFS keeps the hits from setting the level of everything.
const knee = (x: number) => { const a = Math.abs(x); return a < 0.5 ? x : Math.sign(x) * (0.5 + 0.35 * Math.tanh((a - 0.5) / 0.35)); };
for (let i = 0; i < N; i++) { outL[i] = knee(outL[i]!); outR[i] = knee(outR[i]!); }
const out = path.resolve("out", "shorts", `${id}.wav`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, toWav(outL, outR));
if (process.argv.includes("--stem")) {
  const g = Float32Array.from(dry.L, (v, i) => (v + wl[i]! * 6) * FOLEY), h = Float32Array.from(dry.R, (v, i) => (v + wr[i]! * 6) * FOLEY);
  fs.writeFileSync(out.replace(".wav", "-foley.wav"), toWav(g, h));
}
console.log(`wrote ${path.relative(process.cwd(), out)} (${LEN.toFixed(2)} s)`);
