// Shared pieces. Everything is driven by useCurrentFrame(): no CSS transitions,
// so every render is identical frame for frame.
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Freeze, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, EASE_OUT, FONT, POP, SNAP, type Group } from "./theme";
import { SCENARIOS, pounds } from "./facts";

/** 0 → 1 spring that starts at `at` (frames). */
export function useIn(at: number, config: typeof SNAP | typeof POP = SNAP) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - at, fps, config });
}

/**
 * Over the last `dur` frames, the scene's own frame 0 sharpens in on top, so
 * the post loops on X without a jump: the last frame is the first.
 */
export function LoopBack({ at, dur, children }: { at: number; dur: number; children: ReactNode }) {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at, at + dur], [0, 1], { easing: EASE_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (frame < at) return null;
  return (
    <AbsoluteFill style={{ opacity: p, filter: `blur(${(1 - p) * 8}px)` }}>
      <Freeze frame={0}>{children}</Freeze>
    </AbsoluteFill>
  );
}

/** 0 → 1 eased over `dur` frames from `at`. */
export function useT(at: number, dur: number, easing = EASE_OUT) {
  const frame = useCurrentFrame();
  return interpolate(frame, [at, at + dur], [0, 1], { easing, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
}

export const Stage = ({ children, bg = C.bg, style }: { children: ReactNode; bg?: string; style?: CSSProperties }) => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      background: bg,
      fontFamily: FONT,
      color: C.ink,
      overflow: "hidden",
      WebkitFontSmoothing: "antialiased",
      ...style,
    }}
  >
    {children}
  </div>
);

/**
 * Kinetic text, word by word. "roll": each word rolls up from behind a mask,
 * like a split-flap. "blur": each word sharpens from a blur in place. Neither
 * is the generic fade-and-slide-up the skills flag as AI-made.
 */
export function Words({
  text,
  at,
  stagger = 3,
  mode = "roll",
  style,
  color,
  highlight,
}: {
  text: string;
  at: number;
  stagger?: number;
  mode?: "roll" | "blur";
  style?: CSSProperties;
  color?: string;
  /** Words (exact) to set in this colour. */
  highlight?: Record<string, string>;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", columnGap: "0.24em", ...style }}>
      {text.split(" ").map((w, i) => {
        const p = spring({ frame: frame - at - i * stagger, fps, config: SNAP });
        const word = <span style={{ color: highlight?.[w] ?? color }}>{w}</span>;
        if (mode === "blur") {
          return (
            <span key={i} style={{ display: "inline-block", opacity: Math.min(1, p * 1.6), filter: `blur(${(1 - p) * 10}px)` }}>
              {word}
            </span>
          );
        }
        return (
          <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: "0.08em", marginBottom: "-0.08em" }}>
            <span style={{ display: "inline-block", transform: `translateY(${(1 - p) * 105}%)` }}>{word}</span>
          </span>
        );
      })}
    </div>
  );
}

/** A number that rolls from `from` to `to` pence between `at` and `at + dur`. */
export function Money({ from = 0, to, at, dur = 18, style }: { from?: number; to: number; at: number; dur?: number; style?: CSSProperties }) {
  const t = useT(at, dur);
  const v = Math.round(from + (to - from) * t);
  return <span style={{ fontVariantNumeric: "tabular-nums", ...style }}>{pounds(v)}</span>;
}

const GROUP_BG: Record<Group, string> = { tv: C.tv, bank: C.bank, phone: C.phone, own: C.own };

/** The front page's plan chip. `pressAt` is when it's tapped. */
export function Chip({ label, group, at, pressAt, size = 1 }: { label: string; group: Group; at: number; pressAt?: number; size?: number }) {
  const frame = useCurrentFrame();
  const enter = useIn(at);
  const pressed = pressAt != null && frame >= pressAt;
  // A press dips to 0.94 and springs back, like the app's 0.97 press, a touch bigger for video.
  const dip = pressAt == null ? 0 : interpolate(frame, [pressAt - 4, pressAt, pressAt + 6], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10 * size,
        height: 70 * size,
        padding: `0 ${28 * size}px 0 ${pressed ? 22 * size : 28 * size}px`,
        borderRadius: 999,
        border: `${2 * size}px solid ${pressed ? C.ink : C.line}`,
        background: pressed ? GROUP_BG[group] : C.soft,
        fontSize: 30 * size,
        fontWeight: 700,
        whiteSpace: "nowrap",
        opacity: enter,
        transform: `translateY(${(1 - enter) * 16}px) scale(${1 - dip * 0.06})`,
        boxShadow: pressed ? "0 1px 0 rgb(25 28 51 / 5%), 0 14px 30px -16px rgb(25 28 51 / 40%)" : "none",
      }}
    >
      {pressed && <Tick size={22 * size} />}
      {label}
    </div>
  );
}

export const Tick = ({ size = 22, color = "currentColor" }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

/** The front page's result pill: white, or outlined in orange when you pay twice. */
export function Pill({ label, price, twice, at, size = 1 }: { label: string; price?: number; twice?: boolean; at: number; size?: number }) {
  const p = useIn(at, POP);
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10 * size,
        height: 64 * size,
        padding: `0 ${24 * size}px`,
        borderRadius: 999,
        background: C.white,
        color: twice ? C.twice : C.ink,
        boxShadow: twice ? `inset 0 0 0 ${3 * size}px ${C.twice}` : "0 1px 0 rgb(25 28 51 / 5%), 0 12px 26px -16px rgb(25 28 51 / 40%)",
        fontSize: 28 * size,
        fontWeight: 750,
        whiteSpace: "nowrap",
        opacity: Math.min(1, p * 1.4),
        transform: `scale(${0.85 + 0.15 * p})`,
      }}
    >
      {label}
      {twice ? <span>· you pay twice</span> : price != null && <span style={{ color: C.muted, fontWeight: 650 }}>{pounds(price)}</span>}
    </div>
  );
}

/**
 * A price tag that flips over at `flipAt`: front is what you pay (orange),
 * back says it's already included (green). The flip is a 3D turn on X.
 */
export function Tag({ pence, flipAt, backAt, back, size = 1 }: { pence: number; flipAt?: number; backAt?: number; back: string; size?: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const f = flipAt == null ? 0 : spring({ frame: frame - flipAt, fps, config: { damping: 18, stiffness: 200, mass: 0.7 } });
  const g = backAt == null ? 0 : spring({ frame: frame - backAt, fps, config: { damping: 18, stiffness: 200, mass: 0.7 } });
  const angle = f * 180 + g * 180;
  const face: CSSProperties = {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8 * size,
    borderRadius: 14 * size,
    backfaceVisibility: "hidden",
    fontWeight: 850,
    fontSize: 26 * size,
    letterSpacing: "-0.01em",
    whiteSpace: "nowrap",
  };
  return (
    <div style={{ position: "relative", width: 230 * size, height: 56 * size, perspective: 600 }}>
      <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `rotateX(${angle}deg)` }}>
        <div style={{ ...face, background: C.twiceSoft, color: C.twice }}>
          {pounds(pence)}
          <span style={{ fontWeight: 650, fontSize: 22 * size }}>a month</span>
        </div>
        <div style={{ ...face, background: C.winSoft, color: C.win, transform: "rotateX(180deg)", fontSize: 23 * size }}>
          <Tick size={20 * size} />
          {back}
        </div>
      </div>
    </div>
  );
}

/** A finger-sized tap marker that glides to (x, y) and presses at `at`. */
export function Tap({ path }: { path: { x: number; y: number; at: number }[] }) {
  const frame = useCurrentFrame();
  if (path.length === 0) return null;
  // Find the leg we're on and glide between points over the 10 frames before each tap.
  let x = path[0]!.x;
  let y = path[0]!.y;
  for (let i = 0; i < path.length; i++) {
    const p = path[i]!;
    const prev = path[i - 1];
    if (!prev) continue;
    const t = interpolate(frame, [p.at - 12, p.at - 2], [0, 1], { easing: EASE_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    if (frame >= p.at - 12) {
      x = prev.x + (p.x - prev.x) * t;
      y = prev.y + (p.y - prev.y) * t;
    }
  }
  const first = path[0]!.at;
  const last = path[path.length - 1]!.at;
  const appear = interpolate(frame, [first - 16, first - 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const leave = interpolate(frame, [last + 10, last + 18], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const pressing = path.some((p) => frame >= p.at - 3 && frame <= p.at + 4);
  const ring = path.map((p) => interpolate(frame, [p.at, p.at + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })).find((v) => v > 0 && v < 1);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0, opacity: Math.min(appear, leave), pointerEvents: "none", zIndex: 50 }}>
      {ring != null && (
        <div
          style={{
            position: "absolute",
            left: -40,
            top: -40,
            width: 80,
            height: 80,
            borderRadius: 999,
            border: `3px solid ${C.ink}`,
            opacity: 1 - ring,
            transform: `scale(${0.6 + ring * 0.9})`,
          }}
        />
      )}
      <div
        style={{
          position: "absolute",
          left: -22,
          top: -22,
          width: 44,
          height: 44,
          borderRadius: 999,
          background: "rgb(25 28 51 / 82%)",
          boxShadow: "0 0 0 4px rgb(255 255 255 / 70%)",
          transform: `scale(${pressing ? 0.8 : 1})`,
        }}
      />
    </div>
  );
}

/** A line drawn through text, left to right. */
export function Strike({ at, dur = 8, color = C.ink, children }: { at: number; dur?: number; color?: string; children: ReactNode }) {
  const t = useT(at, dur);
  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      {children}
      <span
        style={{
          position: "absolute",
          left: "-4%",
          right: "-4%",
          top: "52%",
          height: "0.09em",
          background: color,
          borderRadius: 99,
          transform: `scaleX(${t})`,
          transformOrigin: "left center",
        }}
      />
    </span>
  );
}

export const Wordmark = ({ size = 1, color = C.ink }: { size?: number; color?: string }) => (
  <div style={{ fontWeight: 850, fontSize: 34 * size, letterSpacing: "-0.03em", color }}>unbundle</div>
);

/**
 * The front page's answer panel for `paid`, built in the video so it stays
 * sharp. Its content is the stack scenario in facts.ts, which verify.ts checks.
 */
export function AnswerCard({ at, width = 820, style }: { at: number; width?: number; style?: CSSProperties }) {
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  const p = useIn(at, POP);
  return (
    <div
      style={{
        width,
        padding: 16,
        borderRadius: 44,
        background: C.white,
        boxShadow: "0 1px 0 rgb(25 28 51 / 5%), 0 30px 60px -30px rgb(25 28 51 / 45%)",
        opacity: Math.min(1, p * 1.5),
        transform: `translateY(${(1 - p) * 60}px) rotate(${(1 - p) * 2}deg)`,
        ...style,
      }}
    >
      <div style={{ borderRadius: 32, background: C.soft, padding: "34px 36px" }}>
        <div style={{ fontSize: 28, fontWeight: 700, color: C.muted }}>Your plans already include</div>
        <div style={{ fontSize: 44, fontWeight: 850, letterSpacing: "-0.03em", margin: "8px 0 22px" }}>4 things you pay for twice</div>
        <div style={{ display: "flex", alignItems: "center", gap: 24, background: C.white, borderRadius: 26, padding: "20px 28px", marginBottom: 24 }}>
          <div style={{ fontSize: 68, fontWeight: 900, letterSpacing: "-0.04em", color: C.twice }}>
            <Money to={SCENARIOS.stack.saving} at={at + s(0.2)} dur={s(0.7)} />
          </div>
          <div style={{ fontSize: 30, fontWeight: 750 }}>a month you can save</div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          {["Netflix", "Disney+", "Uber One", "Apple One"].map((n, i) => (
            <Pill key={n} label={n} twice at={at + s(0.35) + i * 2} />
          ))}
          {["Railcard", "Vue cinema ticket", "Travel insurance"].map((n, i) => (
            <Pill key={n} label={n} at={at + s(0.55) + i * 2} />
          ))}
        </div>
      </div>
    </div>
  );
}
