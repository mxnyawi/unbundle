// The instruments: the sound effects and the lo-fi band. Each returns a mono
// sound starting at t = 0. Choices follow sound/RESEARCH.md: one transient per
// hit, whooshes with the 200–400 Hz mud cut, a shared low layer to glue repeated
// pops, and saturated lows so they still speak on a phone speaker.
import { biquad, env, gain, hit, midi, mix, noise, rng, saturate, sine, SR, type Mono } from "./dsp";

/* ───────────── Effects ───────────── */

/** One key on a soft mechanical keyboard: a bright tick, a body, and the quieter key-up. */
export function key(seed: number, space = false): Mono {
  const r = rng(seed);
  const body = 150 + r() * 70 - (space ? 60 : 0);
  const down = mix(
    [env(biquad(biquad(noise(0.03, seed), "hp", 3200 + r() * 1500), "lp", 9000), hit(0.0005, 0.0035)), 0.7],
    [env(biquad(noise(0.05, seed + 1), "bp", 1100 + r() * 500, 1.8), hit(0.001, 0.01)), 0.6],
    [env(sine(0.06, () => body), hit(0.001, space ? 0.03 : 0.018)), 0.45],
  );
  const up = env(biquad(noise(0.02, seed + 2), "bp", 2400 + r() * 600, 2), hit(0.0005, 0.004));
  const out = new Float32Array(Math.round(0.11 * SR));
  out.set(down);
  const at = Math.round((0.055 + r() * 0.02) * SR);
  for (let i = 0; i < up.length && at + i < out.length; i++) out[at + i]! += up[i]! * 0.22;
  return out;
}

/** A card popping on: a quick downward chirp with a click, over a shared low "glue" layer. */
export function pop(pitch: number, seed: number, glue = 0.35): Mono {
  const chirp = env(sine(0.09, (t) => pitch * (1 + 0.7 * Math.exp(-t / 0.012))), hit(0.001, 0.035));
  const click = env(biquad(noise(0.01, seed), "hp", 4000), hit(0.0003, 0.0015));
  const low = env(sine(0.12, (t) => 70 + 40 * Math.exp(-t / 0.02)), hit(0.002, 0.05));
  return mix([chirp, 0.6], [click, 0.25], [low, glue]);
}

/** A soft tick, for small UI landings (rows, chips, counters). */
export function tick(pitch: number, seed: number): Mono {
  return mix(
    [env(biquad(noise(0.03, seed), "bp", pitch, 4), hit(0.0005, 0.006)), 1],
    [env(sine(0.04, () => pitch / 4), hit(0.001, 0.01)), 0.3],
  );
}

/**
 * A whoosh: band-passed noise whose centre sweeps from→peak→to while it swells
 * and falls away, with the 200–400 Hz mud cut out. `peakAt` is where in the
 * move it is loudest (0–1); match it to the motion's easing.
 */
export function whoosh({ dur, from, peak, to, peakAt = 0.5, seed = 1, body = 0.4 }: { dur: number; from: number; peak: number; to: number; peakAt?: number; seed?: number; body?: number }): Mono {
  const shape = (t: number) => {
    const p = t / dur;
    return p < peakAt ? Math.pow(p / peakAt, 2.2) : Math.pow(Math.max(0, 1 - (p - peakAt) / (1 - peakAt)), 1.6);
  };
  const centre = (t: number) => {
    const p = t / dur;
    return p < peakAt ? from * Math.pow(peak / from, p / peakAt) : peak * Math.pow(to / peak, (p - peakAt) / (1 - peakAt));
  };
  const air = env(biquad(noise(dur, seed), "bp", centre, 1.1), shape);
  const low = env(biquad(noise(dur, seed + 7), "lp", (t) => centre(t) * 0.25, 0.9), shape);
  let w = mix([air, 1], [low, body]);
  w = biquad(w, "peak", 300, 0.8, -9);
  return gain(w, 2.2);
}

/** A reversed-wind build: it swells and brightens, then stops dead. */
export function windRise(dur: number, seed = 5): Mono {
  const p = (t: number) => t / dur;
  let w = biquad(noise(dur, seed), "bp", (t) => 250 * Math.pow(18, Math.pow(p(t), 1.6)), (t) => 1.2 + 3 * p(t));
  w = env(w, (t) => Math.pow(p(t), 2.4) * (1 + 0.15 * Math.sin(2 * Math.PI * 5 * t)));
  // A rising tone underneath, so the build has pitch, not just hiss.
  const tone = env(sine(dur, (t) => 110 * Math.pow(4, Math.pow(p(t), 1.8))), (t) => 0.35 * Math.pow(p(t), 3));
  const out = mix([w, 2.4], [saturate(tone, 2), 0.35]);
  // The last 10 ms fades, so the stop is sudden but doesn't click.
  return env(out, (t) => Math.min(1, (dur - t) / 0.01));
}

/** The reveal's low hit: a pitched-down drop with a short thump, saturated so phones hear it. */
export function boom(seed = 9): Mono {
  const sub = saturate(env(sine(1.4, (t) => 42 + 70 * Math.exp(-t / 0.06)), hit(0.003, 0.45)), 2.5);
  const thump = env(biquad(noise(0.25, seed), "lp", 700), hit(0.001, 0.05));
  const air = env(biquad(noise(0.9, seed + 1), "hp", 5000), hit(0.002, 0.18));
  return mix([sub, 0.85], [thump, 0.6], [air, 0.08]);
}

/**
 * The "twice" motif: a soft marimba-like note. Threads, the "twice" marks and
 * the final number all use it, so the doubles have a sound of their own.
 */
export function plink(note: number, dur = 0.7): Mono {
  const f = midi(note);
  const partial = (m: number, d: number, g: number) => [env(sine(dur, () => f * m), hit(0.0015, d)), g] as [Mono, number];
  return mix(partial(1, 0.32, 0.7), partial(3.93, 0.07, 0.22), partial(9.2, 0.02, 0.08), [env(biquad(noise(0.01, note), "hp", 3000), hit(0.0002, 0.002)), 0.08]);
}

/** A counter's tick, for the number rolling up. */
export const counter = (k: number) => tick(2600 + k * 60, 300 + k);

/* ───────────── The lo-fi band ───────────── */

/** Tape wow: a slow wobble in pitch, which lo-fi lives on (most audible on sustained notes). */
export const wow = (t: number) => 1 + 0.0022 * Math.sin(2 * Math.PI * 0.55 * t) + 0.0008 * Math.sin(2 * Math.PI * 3.1 * t);

/** An electric piano note (two-operator FM, the classic tine recipe), with tremolo. */
export function keys(note: number, dur: number, vel = 1, t0 = 0): Mono {
  const f = midi(note);
  const n = Math.round((dur + 1.2) * SR);
  const out = new Float32Array(n);
  let pc = 0, pm = 0, pt = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const w = wow(t0 + t);
    const index = 1.5 * Math.exp(-t / 0.35) + 0.25;
    pm += (2 * Math.PI * f * w) / SR;
    pt += (2 * Math.PI * f * 14 * w) / SR;
    const tine = Math.sin(pt) * 0.5 * Math.exp(-t / 0.012);
    pc += (2 * Math.PI * f * w) / SR;
    const a = Math.min(1, t / 0.004) * Math.exp(-t / 2.2) * (t > dur ? Math.exp(-(t - dur) / 0.18) : 1);
    out[i] = (Math.sin(pc + index * Math.sin(pm)) + tine) * a * vel * (1 + 0.12 * Math.sin(2 * Math.PI * 4.6 * t));
  }
  return out;
}

export function chord(notes: number[], dur: number, vel = 1, t0 = 0, seed = 1): Mono {
  const r = rng(seed);
  // A slight roll, as a hand would play it.
  return mix(...notes.map((n, k) => [shift(keys(n, dur, vel * (0.85 + 0.15 * r()), t0), 0.012 * k + r() * 0.006), 0.22] as [Mono, number]));
}

function shift(x: Mono, sec: number): Mono {
  const d = Math.round(sec * SR);
  const out = new Float32Array(x.length + d);
  out.set(x, d);
  return out;
}

export function kick(): Mono {
  const body = env(sine(0.5, (t) => 48 + 95 * Math.exp(-t / 0.03)), hit(0.001, 0.16));
  const knock = env(biquad(noise(0.02, 11), "bp", 1500, 1), hit(0.0003, 0.003));
  return saturate(mix([body, 1], [knock, 0.25]), 1.8);
}

export function snare(seed: number): Mono {
  const tone = env(sine(0.2, (t) => 185 + 40 * Math.exp(-t / 0.01)), hit(0.001, 0.05));
  const rattle = env(biquad(biquad(noise(0.3, seed), "bp", 1900, 0.7), "lp", 5000), hit(0.001, 0.09));
  return mix([tone, 0.5], [rattle, 0.9]);
}

export function hat(seed: number, open = false): Mono {
  return env(biquad(noise(open ? 0.25 : 0.06, seed), "hp", 7000), hit(0.0005, open ? 0.06 : 0.014));
}

export function bass(note: number, dur: number): Mono {
  const f = midi(note);
  const b = env(sine(dur + 0.2, (t) => f * wow(t)), (t) => Math.min(1, t / 0.008) * Math.exp(-t / 1.4) * (t > dur ? Math.exp(-(t - dur) / 0.05) : 1));
  return saturate(b, 1.6);
}

/** Vinyl: a low hiss and sparse crackles. A little goes a long way. */
export function vinyl(sec: number, seed = 21): Mono {
  const r = rng(seed);
  const hiss = gain(biquad(biquad(noise(sec, seed), "hp", 900), "lp", 6000), 0.012);
  for (let i = 0; i < hiss.length; i++) {
    if (r() < 7 / SR) {
      const amp = 0.05 + r() * 0.18;
      const w = 4 + Math.floor(r() * 30);
      for (let k = 0; k < w && i + k < hiss.length; k++) hiss[i + k]! += amp * (r() * 2 - 1) * Math.exp(-k / 6);
    }
  }
  return hiss;
}

