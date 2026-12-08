// The launch video. One continuous camera, no slides:
//   a question types itself → the camera pulls back into the mess of
//   subscriptions you pay for, with the doubles picked out → everything stops →
//   unbundle sweeps across → organise, understand, filter → what it adds up
//   to → the address types itself, echoing the opening. Every beat has its own
//   length and its own look; the pace builds to the freeze, then releases.
import type { CSSProperties } from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, EASE_IN_OUT, EASE_OUT, FONT, POP, SNAP } from "./theme";
import { LoopBack, Money, Pill, Stage, Tag, Tick, Words, useIn, useT } from "./parts";
import { NETFLIX_PLANS, PLAN_NAMES, columns, includes, proof } from "./data";
import { PLAN_PRICES, PRICES, SCENARIOS, pounds } from "./facts";

export const LAUNCH_SECONDS = 20.5;
const LOOP = 0.4;
const EASE_DRAWER = Easing.bezier(0.32, 0.72, 0, 1);

// Beats, in seconds. Deliberately uneven: a slow open, an accelerating middle,
// one held breath, then three short demonstrations of different lengths.
const B = {
  zoom: 2.7, // a snap pull-back
  chaos: 3.3, // fully pulled back; the camera creeps in as the mess grows
  netflix: 4.4, // the camera glides double to double, each stop shorter than the last
  disney: 5.45,
  uber: 6.35,
  stop: 7.2, // everything freezes: the held breath
  sweep: 7.65, // unbundle sweeps across
  tagline: 8.4,
  organise: 9.85,
  understand: 11.3,
  filter: 13.4,
  impact: 15.3, // what the doubles add up to: the longest still hold
  end: 17.45,
};
/** How long the camera takes to travel to the next double. */
const GLIDE = 0.5;

/** Deterministic noise in [0, 1). */
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const Launch = () => {
  const { fps } = useVideoConfig();
  return (
    <>
      <Scene />
      <LoopBack at={Math.round((LAUNCH_SECONDS - LOOP) * fps)} dur={Math.round(LOOP * fps)}>
        <Scene />
      </LoopBack>
    </>
  );
};

function Scene() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  return (
    <Stage>
      {frame < s(B.sweep + 0.8) && <Mess />}
      {frame >= s(B.sweep) && <Sweep />}
      {frame >= s(B.organise) && <Product />}
    </Stage>
  );
}

/* ───────────── Typing ───────────── */

/** When each character of `text` appears: an uneven, human rhythm, a beat longer after spaces. */
function typingTimes(text: string, start: number, pre: number, pace: number) {
  const times: number[] = [];
  let t = start;
  for (let i = 0; i < text.length; i++) {
    if (i < pre) {
      times.push(-1e6);
      continue;
    }
    t += (1.3 + rnd(i, 1) * 1.7 + (text[i - 1] === " " ? 1.5 : 0)) * pace;
    times.push(t);
  }
  return times;
}

let ruler: CanvasRenderingContext2D | null = null;
/** Width of each character as typed at this size and weight, kerning included (the font is loaded before any frame renders). */
function charWidths(text: string, size: number, weight: number, spacingEm: number) {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return text.split("").map(() => 0);
  ruler.font = `${weight} ${size}px ${FONT}`;
  const at = (n: number) => ruler!.measureText(text.slice(0, n)).width + n * spacingEm * size;
  return text.split("").map((_, i) => at(i + 1) - at(i));
}

function Typed({ text, start, pre = 0, pace = 1, centre = false, style, highlight, caretColor = C.ink }: { text: string; start: number; pre?: number; pace?: number; centre?: boolean; style?: CSSProperties; highlight?: { word: string; color: string }; caretColor?: string }) {
  const frame = useCurrentFrame();
  const times = typingTimes(text, start, pre, pace);
  const shown = times.filter((t) => t <= frame).length;
  const done = times[times.length - 1]!;
  // Solid while typing; blinks twice a second once done.
  const caretOn = frame < done + 4 || Math.floor((frame - done - 4) / 8) % 2 === 1;
  const hl = highlight ? text.indexOf(highlight.word) : -1;
  // Centred lines keep the typed part in the middle: each letter nudges the line
  // left by half its width, eased over a few frames so the pan glides, not steps.
  let pan = 0;
  if (centre) {
    const size = Number(style?.fontSize ?? 16);
    const spacing = parseFloat(String(style?.letterSpacing ?? "0")) || 0;
    const widths = charWidths(text, size, Number(style?.fontWeight ?? 400), spacing);
    pan = widths.reduce((sum, w, i) => sum + (w / 2) * (1 - interpolate(frame, [times[i]!, times[i]! + 5], [0, 1], { easing: EASE_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" })), 0);
  }
  return (
    <div style={{ whiteSpace: "pre", ...style, transform: pan ? `translateX(${pan}px)` : undefined }}>
      {text
        .slice(0, shown)
        .split("")
        .map((ch, i) => (
          <span key={i} style={{ color: hl >= 0 && i >= hl && i < hl + highlight!.word.length ? highlight!.color : undefined }}>
            {ch}
          </span>
        ))}
      <span style={{ display: "inline-block", width: "0.06em", height: "0.95em", marginLeft: "0.04em", transform: "translateY(0.12em)", background: caretColor, opacity: caretOn ? 1 : 0 }} />
      {/* The untyped rest holds the line's width, so a centred line types left to right instead of drifting. */}
      <span style={{ visibility: "hidden" }}>{text.slice(shown)}</span>
    </div>
  );
}

/* ───────────── The mess ───────────── */

type Kind = "statement" | "toast" | "plan" | "price" | "calendar" | "email";
type Thing = {
  kind: Kind;
  x: number;
  y: number;
  title: string;
  body?: string;
  pence?: number;
  group?: "tv" | "bank" | "phone";
  /** Which double this belongs to, and what it says when picked out. */
  tags?: Partial<Record<Double, string>>;
  at: number; // seconds
};
type Double = "netflix" | "disney" | "uber";

// World coordinates, centred on the question. The doubles stay clear of the
// bottom band, where the captions sit. The camera ends at 0.55 scale,
// so the visible world is about ±1745 × ±980.
const THINGS: Thing[] = [
  // The doubles, spread across the frame so the lines between them cross it.
  { kind: "statement", x: -1180, y: -640, title: "Netflix.com", pence: PRICES.netflix, tags: { netflix: "Paid direct" }, at: 2.7 },
  { kind: "plan", x: 1180, y: -650, title: "EE All Rounder", pence: PLAN_PRICES["ee-all-rounder"], group: "phone", tags: { netflix: "Netflix, your EE extra" }, at: 2.7 },
  { kind: "plan", x: -160, y: 350, title: "Sky Ultimate TV", pence: PLAN_PRICES["sky-ultimate-tv"], group: "tv", tags: { netflix: "Includes Netflix", disney: "Includes Disney+" }, at: 2.9 },
  { kind: "toast", x: 1220, y: 360, title: "Disney+", body: `Renews tomorrow, ${pounds(PRICES["disney-plus"])}`, tags: { disney: "Paid direct" }, at: 2.95 },
  { kind: "toast", x: -1260, y: 330, title: "Uber One", body: `Renews in 3 days, ${pounds(PRICES["uber-one"])}`, tags: { uber: "Paid direct" }, at: 3.0 },
  { kind: "plan", x: 760, y: -280, title: "Monzo Max", pence: PLAN_PRICES["monzo-max"], group: "bank", tags: { uber: "Includes Uber One" }, at: 2.85 },
  // The rest of the noise.
  { kind: "price", x: -620, y: -400, title: "Amazon Prime", pence: PRICES["amazon-prime"], at: 2.85 },
  { kind: "calendar", x: 420, y: -620, title: "14", body: "Audible renews", at: 2.8 },
  { kind: "statement", x: -820, y: 560, title: "Apple.com/bill", pence: PRICES["apple-one"], at: 3.0 },
  { kind: "toast", x: -1420, y: -60, title: "Paramount+", body: "Free trial ends today", at: 2.7 },
  { kind: "price", x: 1480, y: -60, title: "Game Pass Ultimate", pence: PRICES["xbox-game-pass-ultimate"], at: 2.75 },
  { kind: "email", x: 520, y: 560, title: "Tesco Clubcard Plus", body: "Your monthly statement", at: 3.05 },
  { kind: "calendar", x: -360, y: -760, title: "28", body: "Calm Premium renews", at: 2.7 },
  { kind: "statement", x: 900, y: 790, title: "Apple TV", pence: PRICES["apple-tv-plus"], at: 2.8 },
  { kind: "toast", x: 60, y: -480, title: "NOW Entertainment", body: "Payment taken", at: 3.0 },
  { kind: "price", x: -1000, y: -240, title: "Apple Music", pence: PRICES["apple-music"], at: 2.9 },
  { kind: "plan", x: -1380, y: 740, title: "EE Full Works", pence: PLAN_PRICES["ee-full-works"], group: "phone", at: 2.7 },
  { kind: "calendar", x: 1500, y: 700, title: "3", body: "The Times renews", at: 2.8 },
  { kind: "email", x: -760, y: 250, title: "HBO Max", body: "Your plan is changing", at: 3.05 },
  { kind: "toast", x: 560, y: 270, title: "YouTube Premium Lite", body: "Renewed", at: 3.0 },
  // Arriving faster and faster while the doubles are picked out.
  { kind: "toast", x: -980, y: -520, title: "Audible", body: "Your credit expires soon", at: 3.8 },
  { kind: "calendar", x: 1000, y: -470, title: "19", body: "Deliveroo Plus renews", at: 4.25 },
  { kind: "email", x: -200, y: -300, title: "TNT Sports", body: "Payment due", at: 4.6 },
  { kind: "toast", x: 1300, y: 120, title: "hayu", body: "Renews tomorrow", at: 4.9 },
  { kind: "email", x: -1200, y: 120, title: "discovery+", body: "Your free trial is ending", at: 5.15 },
  { kind: "calendar", x: -700, y: 820, title: "22", body: "EA Play renews", at: 5.35 },
  { kind: "toast", x: 380, y: 860, title: "McAfee", body: "Renews in 7 days", at: 5.55 },
  { kind: "email", x: 1150, y: -820, title: "Google AI Pro", body: "Your plan renews soon", at: 5.7 },
  { kind: "toast", x: -1500, y: -400, title: "tastecard", body: "Membership renewed", at: 5.85 },
  { kind: "calendar", x: 230, y: -820, title: "9", body: "Ubisoft+ renews", at: 5.98 },
  { kind: "email", x: 1450, y: 480, title: "Cafeyn", body: "Payment received", at: 6.1 },
];

const CAPTIONS: { at: number; until: number; tag: Double; text: string; hl: string }[] = [
  { at: B.netflix, until: B.disney, tag: "netflix", text: "Netflix, three times", hl: "three" },
  { at: B.disney, until: B.uber, tag: "disney", text: "Disney+, twice", hl: "twice" },
  { at: B.uber, until: B.stop, tag: "uber", text: "Uber One, twice", hl: "twice" },
];

/** How lit one caption's copies are at frame f: eases in at its start, out at its end. */
function envelope(f: number, at: number, until: number, last: boolean) {
  const up = interpolate(f, [at, at + 8], [0, 1], { easing: EASE_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const down = last ? 0 : interpolate(f, [until - 6, until], [0, 1], { easing: EASE_IN_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return up * (1 - down);
}

// The cards' half sizes in world units, for framing a double in the camera.
const HALF = { w: 400, h: 170 };

/** The camera that frames one double: every copy in view, above the caption. */
function frameOf(things: Thing[]) {
  // 1.07: the furthest the parallax can push a card out by the end of the mess.
  const xs = things.flatMap((t) => [t.x * 1.07 - HALF.w, t.x * 1.07 + HALF.w]);
  const ys = things.flatMap((t) => [t.y * 1.07 - HALF.h, t.y * 1.07 + HALF.h]);
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  const z = Math.min(0.64, (1920 - 260) / w, (820 - 140) / h);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  // Centre the copies in the band above the caption (screen y 100–820, so 460).
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2 + (540 - 460) / z;
  return { z, cx, cy };
}

function Mess() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  // Time stops at B.stop: the held breath before the sweep.
  const f = Math.min(frame, s(B.stop) - 1);

  // The camera: a snap pull back (fast out, soft landing) and a slow creep in.
  // Then it glides from double to double, one continuous move, never a cut.
  const pull = interpolate(f, [s(B.zoom), s(B.chaos)], [0, 1], { easing: EASE_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const creep = interpolate(f, [s(B.chaos), s(B.stop)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const pre = interpolate(f, [s(B.chaos), s(B.netflix)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  let cam = { z: (1 + (0.5 - 1) * pull) * (1 + 0.06 * pre), cx: 0, cy: 0 };
  for (const c of CAPTIONS) {
    const g = frameOf(THINGS.filter((t) => t.tags?.[c.tag]));
    const k = interpolate(f, [s(c.at), s(c.at + GLIDE)], [0, 1], { easing: EASE_IN_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    // Zoom moves in log space, so in and out feel the same speed.
    cam = { z: Math.exp(Math.log(cam.z) + (Math.log(g.z) - Math.log(cam.z)) * k), cx: cam.cx + (g.cx - cam.cx) * k, cy: cam.cy + (g.cy - cam.cy) * k };
  }
  const rot = -1.2 * creep;

  const env = CAPTIONS.map((c, k) => envelope(f, s(c.at), s(c.until), k === CAPTIONS.length - 1));
  const dim = interpolate(f, [s(B.netflix), s(B.netflix) + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const shown = THINGS.map((t, i) => ({ t, i })).filter(({ t }) => f >= s(t.at) - 12);
  const litOf = (t: Thing) => {
    let best = { L: 0, note: undefined as string | undefined };
    CAPTIONS.forEach((c, k) => {
      if (t.tags?.[c.tag] && env[k]! > best.L) best = { L: env[k]!, note: t.tags[c.tag] };
    });
    return best;
  };
  const cards = shown.map(({ t, i }) => ({ t, i, ...litOf(t) }));
  const card = ({ t, i, L, note }: (typeof cards)[number]) => <ThingCard key={t.title} t={t} i={i} f={f} creep={creep} L={L} note={note} dim={dim} />;

  const question = "What are you paying for twice?";

  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 960, top: 540, transform: `rotate(${rot}deg) scale(${cam.z}) translate(${-cam.cx}px, ${-cam.cy}px)` }}>
        {cards.filter((c) => c.L === 0).map(card)}
        <div style={{ position: "absolute", left: 0, top: 0, transform: "translate(-50%, -50%)", opacity: 1 - 0.55 * dim }}>
          <div style={{ padding: "0.2em 0.35em", borderRadius: 28, background: pull > 0 ? `rgb(243 241 251 / ${pull * 92}%)` : "transparent" }}>
            <Typed text={question} start={4} pace={0.85} centre highlight={{ word: "twice?", color: C.twice }} style={{ fontSize: 118, fontWeight: 850, letterSpacing: "-0.04em" }} />
          </div>
        </div>
        {/* The threads sit under the lit cards, so they run into them rather than across them. */}
        {CAPTIONS.map((c, k) =>
          env[k]! > 0 ? <Thread key={c.tag} points={THINGS.filter((t) => t.tags?.[c.tag]).map((t) => [t.x, t.y])} at={s(c.at) + 3} f={f} opacity={env[k]!} z={cam.z} /> : null,
        )}
        {cards.filter((c) => c.L > 0).map(card)}
      </div>
      <Caption f={f} />
    </AbsoluteFill>
  );
}

/** One pill for all three captions: it arrives once, and its words roll over as the double changes. */
function Caption({ f }: { f: number }) {
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  const first = CAPTIONS[0]!;
  const p = useIn(s(first.at) - 2, SNAP);
  if (f < s(first.at) - 2) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 110, display: "flex", justifyContent: "center" }}>
      <div style={{ position: "relative", width: 860, height: 112, borderRadius: 999, background: C.ink, overflow: "hidden", opacity: Math.min(1, p * 1.5), transform: `scale(${0.9 + 0.1 * p})` }}>
        {CAPTIONS.map((c, k) => {
          const last = k === CAPTIONS.length - 1;
          const inn = spring({ frame: f - s(c.at) + 3, fps, config: SNAP });
          const out = last ? 0 : interpolate(f, [s(c.until) - 4, s(c.until) + 2], [0, 1], { easing: EASE_IN_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          if (inn <= 0.001 || out >= 1) return null;
          const [head, tail] = c.text.split(", ");
          return (
            <div key={c.tag} style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: "0.24em", fontSize: 68, fontWeight: 850, letterSpacing: "-0.03em", color: C.white, transform: `translateY(${(1 - inn) * 100 - out * 100}%)` }}>
              <span>{head},</span>
              <span style={{ color: "#ff9a5c" }}>{tail}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** A curved orange thread through the copies of one double, with a dot where it meets each. */
function Thread({ points, at, f, opacity, z }: { points: number[][]; at: number; f: number; opacity: number; z: number }) {
  if (points.length < 2) return null;
  // Gentle arcs: each segment bows to one side by a fifth of its length.
  let d = `M${points[0]![0]! + 3000} ${points[0]![1]! + 2000}`;
  let len = 0;
  for (let k = 1; k < points.length; k++) {
    const [x0, y0] = points[k - 1]! as [number, number];
    const [x1, y1] = points[k]! as [number, number];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l = Math.hypot(dx, dy);
    const mx = (x0 + x1) / 2 - (dy / l) * l * 0.2;
    const my = (y0 + y1) / 2 + (dx / l) * l * 0.2;
    d += ` Q${mx + 3000} ${my + 2000} ${x1 + 3000} ${y1 + 2000}`;
    len += l * 1.1;
  }
  const t = interpolate(f, [at, at + 16], [0, 1], { easing: EASE_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // Keep the line the same thickness on screen however far the camera is in.
  const w = 7 / z;
  return (
    <svg width={6000} height={4000} style={{ position: "absolute", left: -3000, top: -2000, overflow: "visible", opacity }}>
      <path d={d} fill="none" stroke={C.twice} strokeWidth={w} strokeLinecap="round" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - t)} />
      {points.map(([x, y], k) => {
        const dot = interpolate(f, [at + (k * 16) / (points.length - 1) - 2, at + (k * 16) / (points.length - 1) + 4], [0, 1], { easing: EASE_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return <circle key={k} cx={x! + 3000} cy={y! + 2000} r={(14 / z) * dot} fill={C.twice} />;
      })}
    </svg>
  );
}

function ThingCard({ t, i, f, creep, L, note: noteText, dim }: { t: Thing; i: number; f: number; creep: number; L: number; note?: string; dim: number }) {
  const { fps } = useVideoConfig();
  const at = Math.round(t.at * fps);
  const p = useIn(at, POP);
  // Each thing bobs on its own slow orbit; nothing in the mess is ever quite still.
  const wob = 7 * Math.sin(f / (11 + rnd(i, 2) * 9) + rnd(i, 3) * 6);
  const rot = (rnd(i, 4) - 0.5) * 9 * (1 - 0.6 * L);
  const ring = L > 0 ? `inset 0 0 0 ${7 * L}px ${C.twice}, ` : "";
  const shadow = `${ring}0 2px 0 rgb(25 28 51 / 6%), 0 30px 60px -32px rgb(25 28 51 / 45%)`;
  // Parallax: nearer things spread outward a little faster as the camera creeps in.
  const depth = 1 + 0.07 * rnd(i, 5) * creep;
  const lit = L > 0.01 ? noteText : undefined;
  const base: CSSProperties = { position: "absolute", left: t.x * depth, top: t.y * depth + wob, transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${(0.88 + 0.12 * p) * (1 + 0.06 * L)})`, opacity: Math.min(1, p * 1.6) * (1 - 0.62 * dim * (1 - L)), boxShadow: shadow };
  const note = lit && <div style={{ marginTop: 10, fontSize: 40, fontWeight: 850, color: C.twice, whiteSpace: "nowrap", opacity: L }}>{lit}</div>;

  switch (t.kind) {
    case "statement":
      return (
        <div style={{ ...base, width: 700, padding: "26px 36px", borderRadius: 22, background: C.white }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 24, fontSize: 50 }}>
            <span style={{ color: C.muted, fontSize: 40, fontWeight: 600 }}>Card</span>
            <span style={{ fontWeight: 750, flex: 1 }}>{t.title}</span>
            <span style={{ fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>−{pounds(t.pence!)}</span>
          </div>
          {note}
        </div>
      );
    case "toast":
      return (
        <div style={{ ...base, width: 660, padding: "26px 34px", borderRadius: 34, background: C.ink, color: C.white, display: "flex", gap: 22, alignItems: "flex-start" }}>
          <div style={{ width: 22, height: 22, borderRadius: 99, background: "#ff9a5c", marginTop: 16, flex: "none" }} />
          <div>
            <div style={{ fontSize: 48, fontWeight: 800 }}>{t.title}</div>
            <div style={{ fontSize: 40, fontWeight: 600, opacity: 0.75 }}>{t.body}</div>
            {lit && <div style={{ marginTop: 10, fontSize: 40, fontWeight: 850, color: "#ff9a5c", opacity: L }}>{lit}</div>}
          </div>
        </div>
      );
    case "plan": {
      const bg = { tv: C.tv, bank: C.bank, phone: C.phone }[t.group!];
      return (
        <div style={{ ...base, width: 620, padding: "34px 40px", borderRadius: 40, background: bg }}>
          <div style={{ fontSize: 58, fontWeight: 850, letterSpacing: "-0.03em" }}>{t.title}</div>
          <div style={{ fontSize: 44, fontWeight: 700, color: C.muted }}>{pounds(t.pence!)} a month</div>
          {note}
        </div>
      );
    }
    case "price":
      return (
        <div style={{ ...base, padding: "28px 34px", borderRadius: 30, background: C.white, boxShadow: shadow }}>
          <div style={{ fontSize: 52, fontWeight: 850, letterSpacing: "-0.03em", marginBottom: 16 }}>{t.title}</div>
          <Tag pence={t.pence!} back="" size={1.6} />
        </div>
      );
    case "calendar":
      return (
        <div style={{ ...base, width: 320, borderRadius: 30, background: C.white, overflow: "hidden", textAlign: "center" }}>
          <div style={{ background: C.twice, color: C.white, fontSize: 32, fontWeight: 800, padding: "10px 0" }}>December</div>
          <div style={{ fontSize: 130, fontWeight: 900, letterSpacing: "-0.05em", lineHeight: 1.05 }}>{t.title}</div>
          <div style={{ fontSize: 34, fontWeight: 700, color: C.muted, padding: "0 16px 22px" }}>{t.body}</div>
        </div>
      );
    case "email":
      return (
        <div style={{ ...base, width: 700, padding: "24px 34px", borderRadius: 18, background: C.soft, border: `3px solid ${C.line}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ width: 18, height: 18, borderRadius: 99, background: C.ink }} />
            <div style={{ fontSize: 48, fontWeight: 800 }}>{t.title}</div>
          </div>
          <div style={{ fontSize: 40, color: C.muted, fontWeight: 600, marginLeft: 34 }}>{t.body}</div>
        </div>
      );
  }
}

/* ───────────── The sweep ───────────── */

function Sweep() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  // An ink band crosses left to right; unbundle is written on it as it passes.
  const p = interpolate(frame, [s(B.sweep), s(B.sweep + 0.6)], [0, 1], { easing: EASE_IN_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const edge = -12 + p * 124; // percent; the edge leans, so it reads as a sweep, not a slide
  const clip = `polygon(0% 0%, ${edge + 6}% 0%, ${edge}% 100%, 0% 100%)`;
  const word = useIn(s(B.sweep + 0.25), POP);
  return (
    <AbsoluteFill style={{ clipPath: clip, background: C.ink, color: C.white, alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontSize: 300, fontWeight: 900, letterSpacing: "-0.06em", lineHeight: 1, transform: `scale(${1.06 - 0.06 * word})` }}>unbundle</div>
      <div style={{ height: 120, marginTop: 24 }}>
        <Words text="UK subscriptions and plans, in one place" at={s(B.tagline)} stagger={3} style={{ fontSize: 60, fontWeight: 700, color: "rgb(255 255 255 / 78%)", justifyContent: "center" }} />
      </div>
    </AbsoluteFill>
  );
}

/* ───────────── The product: organise, understand, filter ───────────── */

const COLS = columns(5);
const COL_X = { tv: 160, bank: 720, phone: 1280 } as const;
const COL_LABEL = { tv: "TV", bank: "Bank account", phone: "Phone" } as const;
const COL_BG = { tv: C.tv, bank: C.bank, phone: C.phone } as const;
const ROW = { top: 400, h: 88, gap: 18 };

function Product() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  // The light page rises over the ink like a sheet.
  const rise = interpolate(frame, [s(B.organise), s(B.organise + 0.55)], [100, 0], { easing: EASE_DRAWER, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const word = frame < s(B.understand) ? "Organise" : frame < s(B.filter) ? "Understand" : "Filter";
  const wordAt = { Organise: s(B.organise + 0.3), Understand: s(B.understand), Filter: s(B.filter) }[word]!;
  return (
    <AbsoluteFill style={{ transform: `translateY(${rise}%)` }}>
      <Stage>
        {frame < s(B.impact) && (
          <Words key={word} text={word} at={wordAt} style={{ position: "absolute", left: 160, top: 110, fontSize: 140, fontWeight: 900, letterSpacing: "-0.05em", lineHeight: 1 }} />
        )}
        {frame < s(B.filter + 0.3) && <Organise />}
        {frame >= s(B.filter) && frame < s(B.impact + 0.3) && <Filter />}
        {frame >= s(B.impact) && frame < s(B.end + 0.3) && <Impact />}
        {frame >= s(B.end) && <End />}
      </Stage>
    </AbsoluteFill>
  );
}

function Organise() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  // At "understand", everything but Sky Ultimate TV leaves, and its row grows into the detail card.
  const others = useT(s(B.understand), s(0.2), EASE_IN_OUT);
  const grow = useT(s(B.understand + 0.1), s(0.5), EASE_IN_OUT);
  const gone = useT(s(B.filter), s(0.2), EASE_IN_OUT);
  return (
    <AbsoluteFill style={{ opacity: 1 - gone }}>
      {(Object.keys(COLS) as (keyof typeof COLS)[]).map((col, ci) => (
        <div key={col}>
          <ColHead label={COL_LABEL[col]} bg={COL_BG[col]} x={COL_X[col]} at={s(B.organise + 0.35) + ci * 3} out={others} />
          {COLS[col].map((name, ri) =>
            name === "Sky Ultimate TV" ? (
              <SkyCard key={name} x={COL_X[col]} y={ROW.top + ri * (ROW.h + ROW.gap)} at={s(B.organise + 0.45) + ci * 3 + ri * 2} grow={grow} />
            ) : (
              <Row key={name} name={name} x={COL_X[col]} y={ROW.top + ri * (ROW.h + ROW.gap)} at={s(B.organise + 0.45) + ci * 3 + ri * 2} out={others} />
            ),
          )}
        </div>
      ))}
    </AbsoluteFill>
  );
}

function ColHead({ label, bg, x, at, out }: { label: string; bg: string; x: number; at: number; out: number }) {
  const p = useIn(at);
  return (
    <div style={{ position: "absolute", left: x, top: 300, width: 480, height: 72, borderRadius: 999, background: bg, display: "flex", alignItems: "center", padding: "0 30px", fontSize: 38, fontWeight: 850, opacity: p * (1 - out), transform: `translateY(${(1 - p) * -14}px)` }}>
      {label}
    </div>
  );
}

function Row({ name, x, y, at, out }: { name: string; x: number; y: number; at: number; out: number }) {
  const p = useIn(at, SNAP);
  // Rows arrive from where the mess was: a little rotated, settling straight.
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 480, height: ROW.h, borderRadius: 22, background: C.white, display: "flex", alignItems: "center", padding: "0 26px", fontSize: 32, fontWeight: 750, whiteSpace: "nowrap", opacity: Math.min(1, p * 1.5) * (1 - out), transform: `translateX(${(1 - p) * 40}px) rotate(${(1 - p) * 4}deg)`, boxShadow: "0 1px 0 rgb(25 28 51 / 5%), 0 16px 30px -22px rgb(25 28 51 / 40%)" }}>
      {name}
    </div>
  );
}

/** Sky Ultimate TV's row, which grows into the detail card for "understand". */
function SkyCard({ x, y, at, grow }: { x: number; y: number; at: number; grow: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (v: number) => Math.round(v * fps);
  const p = useIn(at, SNAP);
  const L = { left: x + (160 - x) * grow, top: y + (300 - y) * grow, width: 480 + (1600 - 480) * grow, height: ROW.h + (600 - ROW.h) * grow };
  const inside = useT(s(B.understand + 0.45), s(0.25));
  const sky = includes("sky-ultimate-tv");
  const quote = proof("sky-ultimate-tv", "netflix");
  const twice = new Set(["Netflix", "Disney+"]);
  const quoteIn = useIn(s(B.understand + 1.05));
  return (
    <div style={{ position: "absolute", ...L, borderRadius: 22 + 18 * grow, background: C.white, opacity: Math.min(1, p * 1.5), boxShadow: "0 1px 0 rgb(25 28 51 / 5%), 0 24px 50px -30px rgb(25 28 51 / 45%)", overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", padding: `${22 + 22 * grow}px ${28 + 22 * grow}px 0` }}>
        <span style={{ fontSize: 32 + 40 * grow, fontWeight: 750 + 150 * grow, letterSpacing: "-0.03em", whiteSpace: "nowrap" }}>Sky Ultimate TV</span>
        {grow > 0.6 && <span style={{ fontSize: 48, fontWeight: 700, color: C.muted, opacity: inside }}>{pounds(PLAN_PRICES["sky-ultimate-tv"])} a month</span>}
      </div>
      {frame >= s(B.understand + 0.45) && (
        <div style={{ padding: "18px 50px 0", opacity: inside }}>
          <div style={{ fontSize: 36, fontWeight: 700, color: C.muted, marginBottom: 18 }}>Includes</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
            {sky.map((n, i) => (
              <Pill key={n} label={n} twice={twice.has(n) && frame >= s(B.understand + 0.8)} at={s(B.understand + 0.5) + i * 2} size={1.45} />
            ))}
          </div>
          <div style={{ marginTop: 44, paddingLeft: 30, borderLeft: `6px solid ${C.line}`, opacity: quoteIn, transform: `translateY(${(1 - quoteIn) * 12}px)` }}>
            <div style={{ fontSize: 46, fontWeight: 600, fontStyle: "italic", lineHeight: 1.25 }}>“{quote.quote}”</div>
            <div style={{ fontSize: 36, fontWeight: 700, color: C.muted, marginTop: 14 }}>Source: {quote.domain}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function Filter() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  const typeAt = s(B.filter + 0.35);
  const settle = useT(s(B.filter + 0.95), s(0.4), EASE_IN_OUT);
  const out = useT(s(B.impact), s(0.2), EASE_IN_OUT);
  const count = useIn(s(B.filter + 1.3), POP);
  const cols = 4;
  const cell = { w: 392, h: 46, gx: 10, gy: 6 };
  const pos = (k: number) => ({ x: 160 + (k % cols) * (cell.w + cell.gx), y: 280 + Math.floor(k / cols) * (cell.h + cell.gy) });
  let m = 0;
  return (
    <AbsoluteFill style={{ opacity: 1 - out }}>
      {/* The search field, typed into like the opening question. */}
      <div style={{ position: "absolute", left: 860, top: 118, width: 900, height: 110, borderRadius: 999, background: C.white, boxShadow: `inset 0 0 0 3px ${C.line}`, display: "flex", alignItems: "center", gap: 22, padding: "0 40px", opacity: useIn(s(B.filter)) }}>
        <svg width={44} height={44} viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth={2.6} strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
        </svg>
        <Typed text="Netflix" start={typeAt} style={{ fontSize: 56, fontWeight: 750 }} />
      </div>
      {PLAN_NAMES.map((name, k) => {
        const hit = NETFLIX_PLANS.has(name);
        const from = pos(k);
        const to = hit ? pos(m++) : from;
        const x = from.x + (to.x - from.x) * settle;
        const y = from.y + (to.y - from.y) * settle;
        return (
          <FilterChip key={name} name={name} x={x} y={y} w={cell.w} h={cell.h} at={s(B.filter + 0.05) + Math.floor(k / 4)} hit={hit} fade={settle} />
        );
      })}
      <div style={{ position: "absolute", left: 160, top: 560, opacity: count, transform: `scale(${0.94 + 0.06 * count})`, transformOrigin: "left center" }}>
        <div style={{ fontSize: 120, fontWeight: 900, letterSpacing: "-0.05em", lineHeight: 1 }}>
          {NETFLIX_PLANS.size} plans
        </div>
        <div style={{ fontSize: 56, fontWeight: 800, color: C.muted }}>can include Netflix</div>
      </div>
    </AbsoluteFill>
  );
}

function FilterChip({ name, x, y, w, h, at, hit, fade }: { name: string; x: number; y: number; w: number; h: number; at: number; hit: boolean; fade: number }) {
  const p = useIn(at, SNAP);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 14, background: C.white, display: "flex", alignItems: "center", padding: "0 18px", fontSize: 28, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", opacity: Math.min(1, p * 1.5) * (hit ? 1 : 1 - fade), boxShadow: hit ? `inset 0 0 0 ${3 * fade}px ${C.ink}` : "none" }}>
      {hit && fade > 0.5 && (
        <span style={{ display: "inline-flex", marginRight: 8, color: C.win }}>
          <Tick size={24} />
        </span>
      )}
      {name}
    </div>
  );
}

/** The release: one number, held longest. It counts up from nothing, then sits still. */
function Impact() {
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  const p = useIn(s(B.impact + 0.15), POP);
  const out = useT(s(B.end), s(0.2), EASE_IN_OUT);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - out }}>
      <Words text="Your Netflix, Disney+ and Uber One doubles" at={s(B.impact + 0.1)} stagger={2} style={{ fontSize: 56, fontWeight: 750, color: C.muted, justifyContent: "center" }} />
      <div style={{ fontSize: 280, fontWeight: 900, letterSpacing: "-0.06em", color: C.twice, lineHeight: 1.05, opacity: Math.min(1, p * 2), transform: `scale(${0.92 + 0.08 * p})` }}>
        <Money to={SCENARIOS.launch.saving} at={s(B.impact + 0.2)} dur={s(0.6)} />
      </div>
      <Words text="a month you could keep" at={s(B.impact + 0.75)} stagger={2} style={{ fontSize: 64, fontWeight: 800, justifyContent: "center" }} />
    </AbsoluteFill>
  );
}

function End() {
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <Typed text="unbundle.uk" start={s(B.end + 0.15)} centre style={{ fontSize: 180, fontWeight: 900, letterSpacing: "-0.05em" }} />
      <div style={{ height: 80, marginTop: 18 }}>
        <Words text="Free, no sign-up, no bank login" at={s(B.end + 1.0)} mode="blur" stagger={2} style={{ fontSize: 50, fontWeight: 700, color: C.muted, justifyContent: "center" }} />
      </div>
    </AbsoluteFill>
  );
}

