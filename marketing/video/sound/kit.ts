// The instruments: the sound effects and the short musical stings. Each returns a mono
// sound starting at t = 0. Choices follow sound/RESEARCH.md: one transient per
// hit, whooshes with the 200–400 Hz mud cut, a shared low layer to glue repeated
// card landings, and saturated lows so they still speak on a phone speaker.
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

/**
 * A card landing, as if placed on a table: a soft paper flick over a low,
 * unpitched thud, with a shared low layer to glue a flurry together. No tone
 * and nothing above about 3 kHz, so a crowd of them reads as cards, not sparkle.
 * `weight` (0–1) makes it heavier: lower and fuller.
 */
export function card(seed: number, weight = 0.5, glue = 0.3): Mono {
  const r = rng(seed);
  const flick = env(biquad(biquad(noise(0.05, seed), "bp", 1300 + r() * 700 - weight * 400, 0.8), "lp", 3000), hit(0.001, 0.008 + 0.004 * r()));
  const thud = env(biquad(noise(0.1, seed + 1), "lp", 260 + r() * 120 - weight * 80, 0.9), hit(0.002, 0.03 + 0.02 * weight));
  const low = env(sine(0.12, (t) => 65 + 25 * Math.exp(-t / 0.015)), hit(0.003, 0.045));
  return mix([flick, 0.55], [thud, 1.4 + weight], [low, glue]);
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

/* ───────────── Stings ───────────── */

/**
 * A soft pad: three slightly detuned band-limited saws per note, low-passed,
 * swelling in and out. Used only under the stings, never as a bed.
 */
export function pad(notes: number[], dur: number, attack = 0.3, release = 0.6): Mono {
  const n = Math.round((dur + release) * SR);
  const out = new Float32Array(n);
  notes.forEach((note, v) => {
    for (const cents of [-7, 0, 6]) {
      const f = midi(note) * Math.pow(2, cents / 1200);
      let ph = (v * 1.7 + cents) % (2 * Math.PI);
      for (let i = 0; i < n; i++) {
        let x = 0;
        for (let h = 1; h <= 10 && f * h < 9000; h++) x += Math.sin(ph * h) / h;
        out[i]! += x;
        ph += (2 * Math.PI * f) / SR;
      }
    }
  });
  const shaped = biquad(biquad(out, "lp", (t) => 900 + 1300 * Math.min(1, t / attack), 0.7), "hp", 120);
  // A smooth swell in, a hold, and a long fade out.
  return env(shaped, (t) => (t < attack ? Math.sin(((t / attack) * Math.PI) / 2) ** 2 : t < dur ? 1 : Math.cos((((t - dur) / release) * Math.PI) / 2) ** 2) * (0.06 / notes.length));
}

/** A quick upward roll of "twice" notes: the sting's bright top. */
export function roll(notes: number[], gap = 0.035, dur = 1.1): Mono {
  const parts = notes.map((n, k) => {
    const x = plink(n, dur);
    const d = Math.round(k * gap * SR);
    const y = new Float32Array(x.length + d);
    y.set(x, d);
    return [y, 0.5 * (0.85 + 0.15 * (k / notes.length))] as [Mono, number];
  });
  return mix(...parts);
}
