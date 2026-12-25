// Shared pieces for the vertical shorts. Everything is a pure function of
// time in seconds, so a frame can be rendered at any rate: the films are drawn
// at 240 fps and averaged down to 60 for real motion blur (shorts/render.mjs).
import type { CSSProperties, ReactNode } from "react";
import { Easing, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, EASE_IN_OUT, EASE_OUT, FONT } from "../theme";
import { OUT_FPS } from "./beats";

/** Seconds since the film began. */
export function useSec() {
  const frame = useCurrentFrame();
  return frame / useVideoConfig().fps;
}
/** Time held to the delivered frame, for changes that must not blend (text, states). */
export const latch = (t: number) => Math.floor(t * OUT_FPS + 1e-6) / OUT_FPS;

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, p: number) => a + (b - a) * p;
/** 0 → 1 over `dur` seconds from `at`. */
export const ramp = (t: number, at: number, dur: number, ease: (x: number) => number = EASE_OUT) => ease(clamp((t - at) / dur));
export const EASE_DRAWER = Easing.bezier(0.32, 0.72, 0, 1);
export { EASE_IN_OUT, EASE_OUT };

/** A critically-tuned spring, solved exactly: 0 → 1 from `at`. z < 1 overshoots a little. */
export function spring(t: number, at: number, w = 22, z = 0.78) {
  const x = t - at;
  if (x <= 0) return 0;
  const d = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * x) * (Math.cos(d * x) + ((z * w) / d) * Math.sin(d * x));
}
/** A knock that rings out: 0, up, and back to rest. */
export const ring = (t: number, at: number, hz: number, decay: number) => (t < at ? 0 : Math.exp(-(t - at) / decay) * Math.sin(2 * Math.PI * hz * (t - at)));

export const GROUND = { tv: C.tv, bank: C.bank, phone: C.phone, own: C.own } as const;

export const Frame = ({ children, bg = C.bg }: { children: ReactNode; bg?: string }) => (
  <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: bg, color: C.ink, fontFamily: FONT, WebkitFontSmoothing: "antialiased" }}>{children}</div>
);

export type LineSpec = { at: number; until: number; text: string; hl?: string; hlColor?: string; size?: number };
/**
 * The one place to read: one line, centred, always at the same height. Each
 * new line focuses in over 0.15 s; the old one has gone by then.
 */
export function Lines({ lines, y = 300, color = C.ink, pad = false }: { lines: LineSpec[]; y?: number; color?: string; /** Clear the ground behind the words, where something hangs through them. */ pad?: boolean }) {
  const t = useSec();
  const line = lines.find((l) => latch(t) >= l.at - 1e-4 && latch(t) < l.until - 1e-4);
  if (!line) return null;
  const p = line.at < 0.01 ? 1 : ramp(t, line.at, 0.15);
  const out = ramp(t, line.until - 0.07, 0.07, (x) => x);
  const [a, b] = line.hl ? line.text.split(line.hl) : [line.text, ""];
  return (
    <div style={{ position: "absolute", left: 40, right: 40, top: y, transform: `translateY(-50%) translateY(${(1 - p) * 14}px)`, textAlign: "center", whiteSpace: "pre-line", fontSize: line.size ?? 88, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1.06, color, opacity: p * (1 - out), filter: p < 1 ? `blur(${(1 - p) * 7}px)` : undefined }}>
      <span style={pad ? { display: "inline-block", background: C.bg, padding: "6px 24px", borderRadius: 40 } : undefined}>
        {a}
        {line.hl && <span style={{ color: line.hlColor ?? C.twice }}>{line.hl}</span>}
        {b}
      </span>
    </div>
  );
}

/** A subscription as a pill, in the colour of the plan it came from. */
export function Pill({ label, price, bg, ring: outline, size = 44, h = 100, style }: { label: string; price?: string; bg: string; ring?: number; size?: number; h?: number; style?: CSSProperties }) {
  const k = clamp(outline ?? 0);
  return (
    <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: size * 0.32, height: h, padding: `0 ${h * 0.38}px`, boxSizing: "border-box", borderRadius: 999, background: bg, color: k > 0.5 ? C.twice : C.ink, fontSize: size, fontWeight: 750, letterSpacing: "-0.01em", whiteSpace: "nowrap", boxShadow: `inset 0 0 0 ${k * 6}px ${C.twice}, inset 0 -5px 0 rgb(25 28 51 / 7%), 0 12px 22px -14px rgb(25 28 51 / 45%)`, ...style }}>
      <span>{label}</span>
      {price && <span style={{ fontVariantNumeric: "tabular-nums" }}>{price}</span>}
    </div>
  );
}

/** The app's rolling number: each digit is a column that turns to its figure. */
export function Rolling({ from, to, at, dur = 0.7, size, color = C.twice }: { from: string; to: string; at: number; dur?: number; size: number; color?: string }) {
  const t = useSec();
  const a = from.padStart(to.length, " ");
  const step = size * 1.0;
  return (
    <div style={{ display: "inline-flex", height: step, overflow: "hidden", fontSize: size, lineHeight: `${step}px`, fontWeight: 900, letterSpacing: "-0.045em", color, fontVariantNumeric: "tabular-nums" }}>
      {to.split("").map((ch, i) => {
        const was = a[i]!;
        const p = ramp(t, at + (to.length - 1 - i) * 0.045, dur, EASE_OUT);
        if (!/\d/.test(ch)) return <span key={i}>{ch}</span>;
        // A digit the old figure didn't have opens its own place first.
        const open = /\d/.test(was) ? 1 : ramp(t, at, 0.16);
        // Turn at least one full round, so every column moves.
        const start = /\d/.test(was) ? Number(was) : 0;
        const travel = ((Number(ch) - start + 10) % 10) + 10;
        const pos = start + travel * p;
        const speed = Math.abs(ramp(t + 0.004, at + (to.length - 1 - i) * 0.045, dur) - p) * travel * step;
        return (
          <span key={i} style={{ display: "inline-block", position: "relative", width: `${0.6 * open}em`, height: step, opacity: open }}>
            {[Math.floor(pos), Math.floor(pos) + 1].map((n) => (
              <span key={n} style={{ position: "absolute", left: 0, right: 0, textAlign: "center", transform: `translateY(${(n - pos) * step}px)`, filter: speed > 2 ? `blur(${Math.min(4, speed / 6)}px)` : undefined }}>
                {n % 10}
              </span>
            ))}
          </span>
        );
      })}
    </div>
  );
}

/** A finger on the glass: glides to each point and presses at `at`. */
export function Finger({ path, from }: { path: { x: number; y: number; at: number }[]; from: number }) {
  const t = useSec();
  const last = path[path.length - 1]!;
  if (t < from || t > last.at + 0.4) return null;
  let { x, y } = path[0]!;
  x += 160 * (1 - ramp(t, from, path[0]!.at - from - 0.05));
  y += 220 * (1 - ramp(t, from, path[0]!.at - from - 0.05));
  for (let i = 1; i < path.length; i++) {
    const p = ramp(t, path[i - 1]!.at + 0.07, path[i]!.at - path[i - 1]!.at - 0.12, EASE_IN_OUT);
    x = mix(x, path[i]!.x, p);
    y = mix(y, path[i]!.y, p);
  }
  const press = path.reduce((m, p) => Math.max(m, ramp(t, p.at - 0.05, 0.05) * (1 - ramp(t, p.at + 0.03, 0.14))), 0);
  const show = ramp(t, from, 0.12) * (1 - ramp(t, last.at + 0.2, 0.16));
  return (
    <>
      {path.map((p) => {
        const r = ramp(t, p.at, 0.36);
        return r > 0 && r < 1 ? <div key={p.at} style={{ position: "absolute", left: p.x - 80, top: p.y - 80, width: 160, height: 160, borderRadius: 999, border: `6px solid ${C.ink}`, opacity: (1 - r) * 0.5, transform: `scale(${0.35 + r * 0.75})` }} /> : null;
      })}
      <div style={{ position: "absolute", left: x - 38, top: y - 38, width: 76, height: 76, borderRadius: 999, background: "rgb(25 28 51 / 72%)", boxShadow: "0 0 0 5px rgb(255 255 255 / 75%), 0 14px 30px -8px rgb(25 28 51 / 50%)", opacity: show, transform: `scale(${1 - press * 0.22})` }} />
    </>
  );
}

/** The real app, as photographed by shorts/capture.cjs, in a rounded window. `scroll` is in the app's own pixels. */
export function AppWindow({ src, scroll, x = 100, y = 440, w = 880, h = 1070, children, style }: { src: string; scroll: number; x?: number; y?: number; w?: number; h?: number; children?: ReactNode; style?: CSSProperties }) {
  const k = w / 390;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 60, overflow: "hidden", background: C.bg, boxShadow: "0 0 0 3px rgb(25 28 51 / 8%), 0 50px 90px -40px rgb(25 28 51 / 55%)", ...style }}>
      <Img src={staticFile(`shorts/${src}`)} style={{ position: "absolute", left: 0, top: 0, width: w, transform: `translateY(${-scroll * k}px)` }} />
      {children}
    </div>
  );
}

/** The signature. The address is the call to action; it lands whole and then nothing moves. */
export function End({ at, line, hl, y = 760, bg, note = "Free. No sign-up, no bank linking.", fine }: { fine?: string; at: number; line: string; hl?: string; y?: number; bg?: string; note?: string }) {
  const t = useSec();
  if (latch(t) < at - 1e-4) return null;
  const p = ramp(t, at, 0.16);
  const s = spring(t, at + 0.2, 26, 0.8);
  const n = ramp(t, at + 0.5, 0.2);
  const [a, b] = hl ? line.split(hl) : [line, ""];
  return (
    <div style={{ position: "absolute", inset: 0, background: bg }}>
      <div style={{ position: "absolute", left: 60, right: 60, top: y, transform: "translateY(-50%)", textAlign: "center", whiteSpace: "pre-line", fontSize: 104, fontWeight: 850, letterSpacing: "-0.045em", lineHeight: 1.02, opacity: p, filter: p < 1 ? `blur(${(1 - p) * 8}px)` : undefined }}>
        {a}
        {hl && <span style={{ color: C.twice }}>{hl}</span>}
        {b}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: y + 190, display: "flex", justifyContent: "center" }}>
        <div style={{ height: 148, padding: "0 72px", display: "flex", alignItems: "center", borderRadius: 999, background: C.ink, color: C.white, fontSize: 80, fontWeight: 850, letterSpacing: "-0.035em", opacity: clamp(s * 2.5), transform: `scale(${0.86 + 0.14 * s})` }}>unbundle.uk</div>
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: y + 380, textAlign: "center", fontSize: 40, fontWeight: 600, color: "#3f4359", opacity: n }}>{note}</div>
      {fine && <div style={{ position: "absolute", left: 60, right: 60, top: y + 640, textAlign: "center", fontSize: 32, fontWeight: 600, color: "#3f4359", opacity: n }}>{fine}</div>}
    </div>
  );
}
