// The launch video. One continuous camera, no slides:
//   a question types itself → the camera pulls back into the mess of
//   subscriptions you pay for, with the doubles picked out → everything stops →
//   unbundle sweeps across → organise, understand, filter → what it adds up
//   to → the address types itself, echoing the opening. Every beat has its own
//   length and its own look; the pace builds to the freeze, then releases.
import type { CSSProperties } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, EASE_IN_OUT, EASE_OUT, POP, SNAP } from "./theme";
import { LoopBack, Money, Pill, Stage, Tag, Tick, Words, useIn, useT } from "./parts";
import { NETFLIX_PLANS, PLAN_NAMES, columns, includes, proof } from "./data";
import { PLAN_PRICES, PRICES, SCENARIOS, pounds } from "./facts";

export const LAUNCH_SECONDS = 19.6;
const LOOP = 0.4;
const EASE_DRAWER = Easing.bezier(0.32, 0.72, 0, 1);

// Beats, in seconds. Deliberately uneven: a slow open, an accelerating middle,
// one held breath, then three short demonstrations of different lengths.
const B = {
  zoom: 2.2, // a snap pull-back
  chaos: 2.8, // fully pulled back; the camera creeps in as the mess grows
  netflix: 4.1, // three punch-ins, each shorter than the last
  disney: 5.0,
  uber: 5.7,
  stop: 6.25, // everything freezes: the held breath
  sweep: 6.7, // unbundle sweeps across
  tagline: 7.45,
  organise: 8.9,
  understand: 10.35,
  filter: 12.45,
  impact: 14.35, // what the doubles add up to: the longest still hold
  end: 16.5,
};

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
function typingTimes(text: string, start: number, pre: number) {
  const times: number[] = [];
  let t = start;
  for (let i = 0; i < text.length; i++) {
    if (i < pre) {
      times.push(-1e6);
      continue;
    }
    t += 1.3 + rnd(i, 1) * 1.7 + (text[i - 1] === " " ? 1.5 : 0);
    times.push(t);
  }
  return times;
}

function Typed({ text, start, pre = 0, style, highlight, caretColor = C.ink }: { text: string; start: number; pre?: number; style?: CSSProperties; highlight?: { word: string; color: string }; caretColor?: string }) {
  const frame = useCurrentFrame();
  const times = typingTimes(text, start, pre);
  const shown = times.filter((t) => t <= frame).length;
  const done = times[times.length - 1]!;
  // Solid while typing; blinks twice a second once done.
  const caretOn = frame < done + 4 || Math.floor((frame - done - 4) / 8) % 2 === 1;
  const hl = highlight ? text.indexOf(highlight.word) : -1;
  return (
    <div style={{ whiteSpace: "pre", ...style }}>
      {text
        .slice(0, shown)
        .split("")
        .map((ch, i) => (
          <span key={i} style={{ color: hl >= 0 && i >= hl && i < hl + highlight!.word.length ? highlight!.color : undefined }}>
            {ch}
          </span>
        ))}
      <span style={{ display: "inline-block", width: "0.06em", height: "0.95em", marginLeft: "0.04em", transform: "translateY(0.12em)", background: caretColor, opacity: caretOn ? 1 : 0 }} />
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
  { kind: "statement", x: -1180, y: -640, title: "Netflix.com", pence: PRICES.netflix, tags: { netflix: "Paid direct" }, at: 2.2 },
  { kind: "plan", x: 1180, y: -650, title: "EE All Rounder", pence: PLAN_PRICES["ee-all-rounder"], group: "phone", tags: { netflix: "Netflix, your EE extra" }, at: 2.2 },
  { kind: "plan", x: -160, y: 350, title: "Sky Ultimate TV", pence: PLAN_PRICES["sky-ultimate-tv"], group: "tv", tags: { netflix: "Includes Netflix", disney: "Includes Disney+" }, at: 2.4 },
  { kind: "toast", x: 1220, y: 360, title: "Disney+", body: `Renews tomorrow, ${pounds(PRICES["disney-plus"])}`, tags: { disney: "Paid direct" }, at: 2.45 },
  { kind: "toast", x: -1260, y: 330, title: "Uber One", body: `Renews in 3 days, ${pounds(PRICES["uber-one"])}`, tags: { uber: "Paid direct" }, at: 2.5 },
  { kind: "plan", x: 760, y: -280, title: "Monzo Max", pence: PLAN_PRICES["monzo-max"], group: "bank", tags: { uber: "Includes Uber One" }, at: 2.35 },
  // The rest of the noise.
  { kind: "price", x: -620, y: -400, title: "Amazon Prime", pence: PRICES["amazon-prime"], at: 2.35 },
  { kind: "calendar", x: 420, y: -620, title: "14", body: "Audible renews", at: 2.3 },
  { kind: "statement", x: -820, y: 560, title: "Apple.com/bill", pence: PRICES["apple-one"], at: 2.5 },
  { kind: "toast", x: -1420, y: -60, title: "Paramount+", body: "Free trial ends today", at: 2.2 },
  { kind: "price", x: 1480, y: -60, title: "Game Pass Ultimate", pence: PRICES["xbox-game-pass-ultimate"], at: 2.25 },
  { kind: "email", x: 520, y: 560, title: "Tesco Clubcard Plus", body: "Your monthly statement", at: 2.55 },
  { kind: "calendar", x: -360, y: -760, title: "28", body: "Calm Premium renews", at: 2.2 },
  { kind: "statement", x: 900, y: 790, title: "Apple TV", pence: PRICES["apple-tv-plus"], at: 2.3 },
  { kind: "toast", x: 60, y: -480, title: "NOW Entertainment", body: "Payment taken", at: 2.5 },
  { kind: "price", x: -1000, y: -240, title: "Apple Music", pence: PRICES["apple-music"], at: 2.4 },
  { kind: "plan", x: -1380, y: 740, title: "EE Full Works", pence: PLAN_PRICES["ee-full-works"], group: "phone", at: 2.2 },
  { kind: "calendar", x: 1500, y: 700, title: "3", body: "The Times renews", at: 2.3 },
  { kind: "email", x: -760, y: 250, title: "HBO Max", body: "Your plan is changing", at: 2.55 },
  { kind: "toast", x: 560, y: 270, title: "YouTube Premium Lite", body: "Renewed", at: 2.5 },
  // Arriving faster and faster while the doubles are picked out.
  { kind: "toast", x: -980, y: -520, title: "Audible", body: "Your credit expires soon", at: 3.3 },
  { kind: "calendar", x: 1000, y: -470, title: "19", body: "Deliveroo Plus renews", at: 3.75 },
  { kind: "email", x: -200, y: -300, title: "TNT Sports", body: "Payment due", at: 4.1 },
  { kind: "toast", x: 1300, y: 120, title: "hayu", body: "Renews tomorrow", at: 4.4 },
  { kind: "email", x: -1200, y: 120, title: "discovery+", body: "Your free trial is ending", at: 4.65 },
  { kind: "calendar", x: -700, y: 820, title: "22", body: "EA Play renews", at: 4.85 },
  { kind: "toast", x: 380, y: 860, title: "McAfee", body: "Renews in 7 days", at: 5.05 },
  { kind: "email", x: 1150, y: -820, title: "Google AI Pro", body: "Your plan renews soon", at: 5.2 },
  { kind: "toast", x: -1500, y: -400, title: "tastecard", body: "Membership renewed", at: 5.35 },
  { kind: "calendar", x: 230, y: -820, title: "9", body: "Ubisoft+ renews", at: 5.48 },
  { kind: "email", x: 1450, y: 480, title: "Cafeyn", body: "Payment received", at: 5.6 },
];

const CAPTIONS: { at: number; until: number; tag: Double; text: string; hl: string }[] = [
  { at: B.netflix, until: B.disney, tag: "netflix", text: "Netflix, three times", hl: "three" },
  { at: B.disney, until: B.uber, tag: "disney", text: "Disney+, twice", hl: "twice" },
  { at: B.uber, until: B.stop, tag: "uber", text: "Uber One, twice", hl: "twice" },
];

function Mess() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  // Time stops at B.stop: the held breath before the sweep.
  const f = Math.min(frame, s(B.stop));

  // The camera: a snap pull back (fast out, soft landing), then a slow creep in
  // that tightens the frame as the mess grows. Each double gets a hard punch-in.
  const pull = interpolate(f, [s(B.zoom), s(B.chaos)], [0, 1], { easing: EASE_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const creep = interpolate(f, [s(B.chaos), s(B.stop)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cap = CAPTIONS.find((c) => f >= s(c.at) && f < s(c.until));
  const punch = cap ? 1 + 0.07 * (CAPTIONS.indexOf(cap) + 1) : 1;
  const z = (1 + (0.5 - 1) * pull) * (1 + 0.08 * creep) * punch;
  const rot = -1.4 * creep;
  const cy = 30 * creep;

  // Each thing keeps its own index, so its tilt and bob never change as others arrive.
  const shown = THINGS.map((t, i) => ({ t, i })).filter(({ t }) => f >= s(t.at) - 12);
  const lit = cap ? shown.filter(({ t }) => t.tags?.[cap.tag]).map(({ t }) => t) : [];

  // The question stays where it was typed, the one still thing in the middle.
  const question = "What are you paying for twice?";

  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 960, top: 540, transform: `rotate(${rot}deg) scale(${z}) translate(0px, ${-cy}px)` }}>
        {/* The picked-out copies are drawn last, so nothing lands on top of them. */}
        {shown
          .map(({ t, i }) => ({ t, i, on: !!(cap && t.tags?.[cap.tag]) }))
          .sort((a, b) => Number(a.on) - Number(b.on))
          .map(({ t, i }) => (
            <ThingCard key={t.title} t={t} i={i} f={f} creep={creep} lit={cap ? t.tags?.[cap.tag] : undefined} dim={!!cap && !t.tags?.[cap.tag]} />
          ))}
        {cap && <Thread key={cap.tag} points={lit.map((t) => [t.x, t.y])} at={s(cap.at)} f={f} />}
        <div style={{ position: "absolute", left: 0, top: 0, transform: "translate(-50%, -50%)" }}>
          <div style={{ padding: "0.2em 0.35em", borderRadius: 28, background: pull > 0 ? `rgb(243 241 251 / ${pull * 92}%)` : "transparent" }}>
            <Typed text={question} start={0} pre={12} highlight={{ word: "twice?", color: C.twice }} style={{ fontSize: 118, fontWeight: 850, letterSpacing: "-0.04em" }} />
          </div>
        </div>
      </div>

      {/* The caption: one at a time, in screen space, so it stays readable. */}
      {cap && (
        <div key={cap.tag} style={{ position: "absolute", left: 0, right: 0, bottom: 110, display: "flex", justifyContent: "center" }}>
          <div style={{ background: C.ink, color: C.white, borderRadius: 999, padding: "18px 44px 22px", fontSize: 68, fontWeight: 850, letterSpacing: "-0.03em" }}>
            <Words text={cap.text} at={s(cap.at) - 5} stagger={2} highlight={{ [cap.hl]: "#ff9a5c" }} />
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
}

/** An orange thread drawn through the copies of one double. */
function Thread({ points, at, f }: { points: number[][]; at: number; f: number }) {
  if (points.length < 2) return null;
  const d = points.map(([x, y], i) => `${i ? "L" : "M"}${x! + 3000} ${y! + 2000}`).join(" ");
  let len = 0;
  for (let i = 1; i < points.length; i++) len += Math.hypot(points[i]![0]! - points[i - 1]![0]!, points[i]![1]! - points[i - 1]![1]!);
  const t = interpolate(f, [at, at + 10], [0, 1], { easing: EASE_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <svg width={6000} height={4000} style={{ position: "absolute", left: -3000, top: -2000, overflow: "visible", pointerEvents: "none" }}>
      <path d={d} fill="none" stroke={C.twice} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - t)} />
    </svg>
  );
}

function ThingCard({ t, i, f, creep, lit, dim }: { t: Thing; i: number; f: number; creep: number; lit?: string; dim: boolean }) {
  const { fps } = useVideoConfig();
  const at = Math.round(t.at * fps);
  const p = useIn(at, POP);
  // Each thing bobs on its own slow orbit; nothing in the mess is ever quite still.
  const wob = 7 * Math.sin(f / (11 + rnd(i, 2) * 9) + rnd(i, 3) * 6);
  const rot = (rnd(i, 4) - 0.5) * 9;
  const ring = lit ? `inset 0 0 0 7px ${C.twice}, ` : "";
  const shadow = `${ring}0 2px 0 rgb(25 28 51 / 6%), 0 30px 60px -32px rgb(25 28 51 / 45%)`;
  // Parallax: nearer things spread outward a little faster as the camera creeps in.
  const depth = 1 + 0.07 * rnd(i, 5) * creep;
  const base: CSSProperties = { position: "absolute", left: t.x * depth, top: t.y * depth + wob, transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${(0.88 + 0.12 * p) * (lit ? 1.08 : 1)})`, opacity: Math.min(1, p * 1.6) * (dim ? 0.4 : 1), boxShadow: shadow };
  const note = lit && <div style={{ marginTop: 10, fontSize: 40, fontWeight: 850, color: C.twice, whiteSpace: "nowrap" }}>{lit}</div>;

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
            {lit && <div style={{ marginTop: 10, fontSize: 40, fontWeight: 850, color: "#ff9a5c" }}>{lit}</div>}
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
      <Typed text="unbundle.uk" start={s(B.end + 0.15)} style={{ fontSize: 180, fontWeight: 900, letterSpacing: "-0.05em" }} />
      <div style={{ height: 80, marginTop: 18 }}>
        <Words text="Free, no sign-up, no bank login" at={s(B.end + 1.0)} mode="blur" stagger={2} style={{ fontSize: 50, fontWeight: 700, color: C.muted, justifyContent: "center" }} />
      </div>
    </AbsoluteFill>
  );
}

