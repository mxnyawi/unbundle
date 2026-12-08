// The sounds: light typing and the transitions. Each returns a mono sound
// starting at t = 0. Choices follow sound/RESEARCH.md: one transient per hit,
// whooshes with the 200–400 Hz mud cut, and a saturated low hit so it still
// speaks on a phone speaker. Nothing is pitched: no notes, no music.
import { biquad, env, gain, hit, mix, noise, rng, saturate, sine, SR, type Mono } from "./dsp";

/**
 * One key on a light, low-profile keyboard: a short bright tick and a quieter
 * key-up. No low body, so it clicks rather than thumps.
 */
export function key(seed: number, space = false): Mono {
  const r = rng(seed);
  const down = mix(
    [env(biquad(biquad(noise(0.02, seed), "hp", 3800 + r() * 1200), "lp", 7500), hit(0.0003, 0.002)), 0.35],
    [env(biquad(noise(0.03, seed + 1), "bp", 2500 + r() * 900 - (space ? 500 : 0), 1.4), hit(0.0005, space ? 0.008 : 0.005)), 0.8],
  );
  const up = env(biquad(noise(0.015, seed + 2), "bp", 3400 + r() * 600, 2), hit(0.0003, 0.0025));
  const out = new Float32Array(Math.round(0.09 * SR));
  out.set(down);
  const at = Math.round((0.045 + r() * 0.02) * SR);
  for (let i = 0; i < up.length && at + i < out.length; i++) out[at + i]! += up[i]! * 0.18;
  return out;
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

/** The reveal's low hit: a pitched-down drop with a short thump, saturated so phones hear it. */
export function boom(seed = 9): Mono {
  const sub = saturate(env(sine(1.4, (t) => 42 + 70 * Math.exp(-t / 0.06)), hit(0.003, 0.45)), 2.5);
  const thump = env(biquad(noise(0.25, seed), "lp", 700), hit(0.001, 0.05));
  const air = env(biquad(noise(0.9, seed + 1), "hp", 5000), hit(0.002, 0.18));
  return mix([sub, 0.85], [thump, 0.6], [air, 0.08]);
}
