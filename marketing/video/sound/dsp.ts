// A tiny offline synthesiser for the launch video's sound. Every sound is made
// here from oscillators and noise, so nothing is sampled and nothing needs a
// licence. Mono sounds are Float32Arrays at SR; the mix is stereo.

export const SR = 48000;
export type Mono = Float32Array;

/** Seeded noise, so every render sounds the same. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const len = (sec: number) => Math.max(1, Math.round(sec * SR));
export const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
export const db = (d: number) => Math.pow(10, d / 20);

export function noise(sec: number, seed: number): Mono {
  const r = rng(seed);
  const out = new Float32Array(len(sec));
  for (let i = 0; i < out.length; i++) out[i] = r() * 2 - 1;
  return out;
}

/** A sine whose frequency follows f(t) (Hz, t in seconds). */
export function sine(sec: number, f: (t: number) => number, phase = 0): Mono {
  const out = new Float32Array(len(sec));
  let ph = phase;
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.sin(ph);
    ph += (2 * Math.PI * f(i / SR)) / SR;
  }
  return out;
}

/** Multiply by an envelope of t (seconds). */
export function env(x: Mono, e: (t: number) => number): Mono {
  for (let i = 0; i < x.length; i++) x[i]! *= e(i / SR);
  return x;
}

/** Fast attack, exponential decay: the shape of nearly every hit. */
export const hit = (attack: number, decay: number) => (t: number) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));

export function mix(...parts: [Mono, number][]): Mono {
  const n = Math.max(...parts.map(([p]) => p.length));
  const out = new Float32Array(n);
  for (const [p, g] of parts) for (let i = 0; i < p.length; i++) out[i]! += p[i]! * g;
  return out;
}

export function gain(x: Mono, g: number): Mono {
  for (let i = 0; i < x.length; i++) x[i]! *= g;
  return x;
}

/** Soft clipping: adds the harmonics that let low notes speak on phone speakers. */
export function saturate(x: Mono, drive: number): Mono {
  const k = Math.tanh(drive);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i]! * drive) / k;
  return x;
}

type Shape = "lp" | "hp" | "bp" | "peak" | "notch";
/**
 * An RBJ biquad. `f` and `q` may vary with time (seconds); coefficients are
 * recomputed every 16 samples, which is smooth enough for sweeps.
 */
export function biquad(x: Mono, shape: Shape, f: number | ((t: number) => number), q: number | ((t: number) => number) = 0.707, gainDb = 0): Mono {
  const out = new Float32Array(x.length);
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const A = Math.pow(10, gainDb / 40);
  for (let i = 0; i < x.length; i++) {
    if (i % 16 === 0) {
      const t = i / SR;
      const fc = Math.min(SR * 0.45, Math.max(20, typeof f === "number" ? f : f(t)));
      const Q = typeof q === "number" ? q : q(t);
      const w = (2 * Math.PI * fc) / SR;
      const cs = Math.cos(w);
      const al = Math.sin(w) / (2 * Q);
      let a0 = 1;
      if (shape === "lp") [b0, b1, b2, a0, a1, a2] = [(1 - cs) / 2, 1 - cs, (1 - cs) / 2, 1 + al, -2 * cs, 1 - al];
      else if (shape === "hp") [b0, b1, b2, a0, a1, a2] = [(1 + cs) / 2, -(1 + cs), (1 + cs) / 2, 1 + al, -2 * cs, 1 - al];
      else if (shape === "bp") [b0, b1, b2, a0, a1, a2] = [al, 0, -al, 1 + al, -2 * cs, 1 - al];
      else if (shape === "notch") [b0, b1, b2, a0, a1, a2] = [1, -2 * cs, 1, 1 + al, -2 * cs, 1 - al];
      else [b0, b1, b2, a0, a1, a2] = [1 + al * A, -2 * cs, 1 - al * A, 1 + al / A, -2 * cs, 1 - al / A];
      b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    }
    const y = b0 * x[i]! + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]!; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}

/**
 * Run a filter as if the track were a loop: process it twice end to end and
 * keep the second pass, so the filter's state at 0 s is its state at the end.
 */
export function circular(x: Mono, fn: (x: Mono) => Mono): Mono {
  const twice = new Float32Array(x.length * 2);
  twice.set(x);
  twice.set(x, x.length);
  return fn(twice).slice(x.length);
}

/** Solve a CSS cubic-bezier easing at progress p in [0, 1]. */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  return (p: number) => {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    let u = p;
    for (let k = 0; k < 8; k++) {
      const xu = ((ax * u + bx) * u + cx) * u - p;
      const d = (3 * ax * u + 2 * bx) * u + cx;
      if (Math.abs(d) < 1e-6) break;
      u -= xu / d;
    }
    return ((ay * u + by) * u + cy) * u;
  };
}
export const EASE_OUT = bezier(0.23, 1, 0.32, 1);
export const EASE_IN_OUT = bezier(0.77, 0, 0.175, 1);

/** A stereo bus the length of the video. Writes past the end wrap to the start, so the loop is seamless. */
export class Bus {
  L: Float32Array;
  R: Float32Array;
  constructor(public n: number) {
    this.L = new Float32Array(n);
    this.R = new Float32Array(n);
  }
  /** Add a mono sound at `at` seconds. pan: -1 left … 1 right, constant or over the sound's own time. */
  add(x: Mono, at: number, g = 1, pan: number | ((t: number) => number) = 0) {
    const start = Math.round(at * SR);
    for (let i = 0; i < x.length; i++) {
      const p = typeof pan === "number" ? pan : pan(i / SR);
      const a = ((p + 1) * Math.PI) / 4; // equal-power
      const k = (((start + i) % this.n) + this.n) % this.n;
      this.L[k]! += x[i]! * g * Math.cos(a);
      this.R[k]! += x[i]! * g * Math.sin(a);
    }
  }
  /** Add stereo (e.g. a reverb return). */
  addStereo(l: Float32Array, r: Float32Array, g = 1) {
    for (let i = 0; i < this.n; i++) {
      this.L[i]! += l[i]! * g;
      this.R[i]! += r[i]! * g;
    }
  }
}

/**
 * A small Freeverb: eight damped combs and four allpasses per side. To make
 * tails wrap around the loop, run it over the track twice (see build.ts).
 */
export function reverb(L: Float32Array, R: Float32Array, room = 0.78, damp = 0.4) {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((d) => Math.round((d * SR) / 44100));
  const alls = [556, 441, 341, 225].map((d) => Math.round((d * SR) / 44100));
  const run = (inp: Float32Array, spread: number) => {
    const n = inp.length;
    const out = new Float32Array(n);
    for (const d0 of combs) {
      const d = d0 + spread;
      const buf = new Float32Array(d);
      let idx = 0, store = 0;
      for (let i = 0; i < n; i++) {
        const y = buf[idx]!;
        store = y * (1 - damp) + store * damp;
        buf[idx] = inp[i]! * 0.015 + store * room;
        idx = (idx + 1) % d;
        out[i]! += y;
      }
    }
    for (const d0 of alls) {
      const d = d0 + spread;
      const buf = new Float32Array(d);
      let idx = 0;
      for (let i = 0; i < n; i++) {
        const b = buf[idx]!;
        const y = -out[i]! + b;
        buf[idx] = out[i]! + b * 0.5;
        idx = (idx + 1) % d;
        out[i] = y;
      }
    }
    return out;
  };
  return [run(L, 0), run(R, 23)] as const;
}

export function toWav(L: Float32Array, R: Float32Array): Buffer {
  const n = L.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i]!)) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i]!)) * 32767), 46 + i * 4);
  }
  return buf;
}
