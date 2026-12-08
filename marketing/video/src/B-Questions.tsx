// Direction B: a quiz. Three quick rounds, one per plan, each a question the
// viewer tries to answer before the reveal. Then the real question, which the
// app answers. Each round has its own ground colour, the app's group pastels,
// and wipes in over the last.
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { ReactNode } from "react";
import { C, EASE_IN_OUT, EASE_OUT, POP, type Group } from "./theme";
import { AnswerCard, Chip, Strike, Tap, Tick, Words, useIn, useT, Stage } from "./parts";
import { CARD_SPOT, EndCard } from "./EndCard";
import { COUNTS, PLAN_INCLUDES, PLAN_OPTIONS } from "./facts";

export const B_SECONDS = 16;

const BG: Record<Group | "base", string> = { base: C.bg, tv: C.tv, bank: C.bank, phone: C.phone, own: C.own };

export function Questions() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);

  // Round starts, in seconds. The app's answer (the payoff) lands at about 71%.
  const R = { one: 0, two: 3.3, three: 6.5, four: 9.6, card: 10.7, end: 12.3, cta: 13.0, loop: B_SECONDS - 0.4 };
  const loop = useT(s(R.loop), s(0.4), EASE_OUT);

  return (
    <Stage>
      <Round from={-999} to={s(R.two)} bg="tv" n={1} reveal={s(1.75)} question="Which come with Sky Ultimate TV?">
        <Sky reveal={s(1.75)} />
      </Round>
      <Round from={s(R.two)} to={s(R.three)} bg="bank" n={2} reveal={s(R.two + 1.6)} question="What does Monzo Max include?">
        <Monzo at={s(R.two)} reveal={s(R.two + 1.6)} />
      </Round>
      <Round from={s(R.three)} to={s(R.four)} bg="phone" n={3} reveal={s(R.three + 1.7)} question="What can EE Full Works cover?">
        <EE reveal={s(R.three + 1.7)} />
      </Round>
      <Final at={s(R.four)} cardAt={s(R.card)} endAt={s(R.end)} ctaAt={s(R.cta)} loop={loop} />
      {/* The first round comes back over the last 0.4 s, so the post loops. */}
      {frame >= s(R.loop) && (
        <AbsoluteFill style={{ opacity: loop }}>
          <Stage bg={BG.tv}>
            <RoundBody n={1} question="Which come with Sky Ultimate TV?" questionAt={-40} timer={0}>
              <Sky reveal={1e6} />
            </RoundBody>
          </Stage>
        </AbsoluteFill>
      )}
    </Stage>
  );
}

/** One round: its ground wipes in from the left over the round before. */
function Round({
  from,
  to,
  bg,
  n,
  reveal,
  question,
  children,
}: {
  from: number;
  to: number;
  bg: Group;
  n: number;
  reveal: number;
  question: string;
  children: ReactNode;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < from || frame >= to + Math.round(0.4 * fps)) return null;
  const wipe = interpolate(frame, [from, from + Math.round(0.35 * fps)], [100, 0], { easing: EASE_IN_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // The timer runs from when the question has landed until the reveal.
  const qAt = from < 0 ? -40 : from + 6;
  const start = from < 0 ? 0 : from + Math.round(0.4 * fps);
  const timer = interpolate(frame, [start, reveal], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ clipPath: `inset(0 ${wipe}% 0 0)` }}>
      <Stage bg={BG[bg]}>
        <RoundBody n={n} question={question} questionAt={qAt} timer={timer}>
          {children}
        </RoundBody>
      </Stage>
    </AbsoluteFill>
  );
}

function RoundBody({ n, question, questionAt, timer, children }: { n: number; question: string; questionAt: number; timer: number; children: ReactNode }) {
  return (
    <>
      <div style={{ position: "absolute", left: 160, top: 100, fontSize: 34, fontWeight: 800, display: "flex", gap: 18, alignItems: "center" }}>
        <span>unbundle quiz</span>
        <span style={{ color: C.muted, fontWeight: 700 }}>{n} of 3</span>
      </div>
      <Words key={question} text={question} at={questionAt} style={{ position: "absolute", left: 160, top: 160, right: 160, fontSize: 100, fontWeight: 850, letterSpacing: "-0.04em", lineHeight: 1 }} />
      {children}
      {/* The countdown: a bar that runs out at the reveal. */}
      <div style={{ position: "absolute", left: 160, right: 160, bottom: 100, height: 14, borderRadius: 99, background: "rgb(25 28 51 / 10%)" }}>
        <div style={{ height: "100%", borderRadius: 99, background: C.ink, transform: `scaleX(${timer})`, transformOrigin: "left center" }} />
      </div>
    </>
  );
}

/** A big answer card. On reveal it turns green with a tick, or dims and is struck out. */
function Option({ label, at, reveal, right, w, sub }: { label: string; at: number; reveal: number; right: boolean; w: number; sub?: string }) {
  const frame = useCurrentFrame();
  const enter = useIn(at, POP);
  const r = useIn(reveal, POP);
  const shown = frame >= reveal;
  const pulse = right ? interpolate(frame, [reveal, reveal + 5, reveal + 12], [1, 1.05, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  return (
    <div
      style={{
        width: w,
        height: 230,
        borderRadius: 34,
        background: shown ? (right ? C.winSoft : "rgb(255 255 255 / 55%)") : C.white,
        boxShadow: shown && right ? `inset 0 0 0 4px ${C.win}` : "0 1px 0 rgb(25 28 51 / 5%), 0 20px 44px -26px rgb(25 28 51 / 45%)",
        padding: "0 34px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 14,
        opacity: Math.min(1, enter * 1.5),
        transform: `translateY(${(1 - enter) * 40}px) scale(${pulse})`,
      }}
    >
      <div style={{ fontSize: w > 340 ? 54 : 44, fontWeight: 850, letterSpacing: "-0.03em", color: shown && !right ? C.muted : C.ink, lineHeight: 1.05 }}>
        {shown && !right ? <Strike at={reveal} dur={7}>{label}</Strike> : label}
      </div>
      <div style={{ height: 40, display: "flex", alignItems: "center", gap: 10, fontSize: 30, fontWeight: 800, color: right ? C.win : C.muted, opacity: shown ? r : 0, transform: `translateY(${(1 - r) * 10}px)` }}>
        {shown && (right ? <><Tick size={28} /> {sub ?? "Included"}</> : "Not included")}
      </div>
    </div>
  );
}

function Sky({ reveal }: { reveal: number }) {
  const opts = [
    ["Netflix", true],
    ["Disney+", true],
    ["Apple TV+", false],
    ["HBO Max", true],
  ] as const;
  const w = (1600 - 3 * 32) / 4;
  return (
    <>
      <div style={{ position: "absolute", left: 160, right: 160, top: 420, display: "flex", gap: 32 }}>
        {opts.map(([label, right], i) => (
          <Option key={label} label={label} right={right} at={i * 3 - 16} reveal={reveal + i * 3} w={w} />
        ))}
      </div>
      <div style={{ position: "absolute", left: 160, top: 720, fontSize: 60, fontWeight: 850, letterSpacing: "-0.03em" }}>
        <Words text="Three are in, Apple TV+ isn't" at={reveal + 14} mode="blur" />
      </div>
    </>
  );
}

function Monzo({ at, reveal }: { at: number; reveal: number }) {
  const frame = useCurrentFrame();
  const items = PLAN_INCLUDES["monzo-max"];
  // Before the reveal: a big "?" pulses. After: the count runs up as the extras land.
  const r = useIn(reveal, POP);
  const count = Math.min(COUNTS.monzoMaxExtras, Math.max(0, Math.floor((frame - reveal) / 3) + 1));
  const q = useIn(at + 10, POP);
  return (
    <>
      <div style={{ position: "absolute", left: 160, top: 400, width: 420, textAlign: "left" }}>
        <div style={{ fontSize: 260, fontWeight: 900, letterSpacing: "-0.06em", lineHeight: 1, fontVariantNumeric: "tabular-nums", transform: `scale(${frame < reveal ? 0.9 + 0.1 * q : 1})`, transformOrigin: "left center" }}>
          {frame < reveal ? "?" : count}
        </div>
        <div style={{ fontSize: 52, fontWeight: 800, opacity: r }}>extras</div>
      </div>
      <div style={{ position: "absolute", left: 640, right: 160, top: 420, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {items.map((name, i) => (
          <Extra key={name} name={name} at={reveal + i * 3} />
        ))}
      </div>
      {/* Until the reveal, the space holds blank cards the extras will fill. */}
      {frame < reveal && (
        <div style={{ position: "absolute", left: 640, right: 160, top: 420, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          {items.map((name, i) => (
            <Blank key={name} at={at + 8 + i * 2} />
          ))}
        </div>
      )}
    </>
  );
}

function Blank({ at }: { at: number }) {
  const p = useIn(at);
  return <div style={{ height: 92, borderRadius: 24, background: "rgb(255 255 255 / 55%)", opacity: p, transform: `scale(${0.94 + 0.06 * p})` }} />;
}

function Extra({ name, at }: { name: string; at: number }) {
  const p = useIn(at, POP);
  return (
            <div
              style={{
                height: 92,
                borderRadius: 24,
                background: C.white,
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "0 28px",
                fontSize: 40,
                fontWeight: 800,
                letterSpacing: "-0.02em",
                opacity: Math.min(1, p * 1.5),
                transform: `scale(${0.9 + 0.1 * p})`,
                boxShadow: "0 1px 0 rgb(25 28 51 / 5%), 0 16px 32px -22px rgb(25 28 51 / 45%)",
              }}
            >
              <span style={{ color: C.win, display: "flex" }}>
                <Tick size={30} />
              </span>
              {name}
            </div>
  );
}

function EE({ reveal }: { reveal: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opts = PLAN_OPTIONS["ee-full-works"];
  const w = (1600 - 4 * 24) / 5;
  return (
    <>
      <div style={{ position: "absolute", left: 160, right: 160, top: 440, display: "flex", gap: 24 }}>
        {opts.map((label, i) => (
          <Option key={label} label={label.replace(" Ultimate", "")} right at={reveal - Math.round(1.55 * fps) + i * 3} reveal={reveal + i * 3} w={w} sub="Option" />
        ))}
      </div>
      <div style={{ position: "absolute", left: 160, top: 720, fontSize: 60, fontWeight: 850, letterSpacing: "-0.03em", opacity: frame >= reveal ? 1 : 0 }}>
        <Words text="All five, and you pick one" at={reveal + Math.round(0.4 * fps)} mode="blur" />
      </div>
    </>
  );
}

/** The real question, the app's answer, then the call to action. The answer card stays put throughout. */
function Final({ at, cardAt, endAt, ctaAt, loop }: { at: number; cardAt: number; endAt: number; ctaAt: number; loop: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  if (frame < at) return null;
  const wipe = interpolate(frame, [at, at + s(0.35)], [100, 0], { easing: EASE_IN_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const leftOut = interpolate(frame, [endAt, endAt + s(0.2)], [0, 1], { easing: EASE_IN_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const chips = [
    { label: "Sky Ultimate TV", group: "tv" as const },
    { label: "Monzo Max", group: "bank" as const },
    { label: "EE Full Works", group: "phone" as const },
    { label: "Netflix", group: "own" as const },
    { label: "Disney+", group: "own" as const },
    { label: "Uber One", group: "own" as const },
    { label: "Apple One", group: "own" as const },
  ];
  // Chip positions, two to a row on the left, for the tap marker.
  const pos = (i: number) => ({ x: 160 + (i % 2) * 380, y: 470 + Math.floor(i / 2) * 96 });
  const press = (i: number) => at + s(0.55) + i * 6;
  return (
    <AbsoluteFill style={{ clipPath: `inset(0 ${wipe}% 0 0)`, opacity: 1 - loop }}>
      <Stage>
        <div style={{ opacity: 1 - leftOut }}>
          <Words text="So what do you pay twice?" at={at + 6} style={{ position: "absolute", left: 160, top: 150, width: 760, fontSize: 100, fontWeight: 850, letterSpacing: "-0.04em", lineHeight: 1 }} highlight={{ "twice?": C.twice }} />
          <div style={{ position: "absolute", left: 160, top: 410, fontSize: 30, fontWeight: 700, color: C.muted, opacity: useIn(at + s(0.35)) }}>Tap what you pay for, on unbundle</div>
          {chips.map((c, i) => (
            <div key={c.label} style={{ position: "absolute", left: pos(i).x, top: pos(i).y }}>
              <Chip label={c.label} group={c.group} at={at + s(0.4) + i * 2} pressAt={press(i)} />
            </div>
          ))}
          <Tap path={chips.map((_, i) => ({ x: pos(i).x + 110, y: pos(i).y + 36, at: press(i) }))} />
        </div>
        <AnswerCard at={cardAt} width={CARD_SPOT.width} style={{ position: "absolute", right: CARD_SPOT.right, top: CARD_SPOT.top }} />
        <EndCard at={endAt} ctaAt={ctaAt} out={0} card={false} />
      </Stage>
    </AbsoluteFill>
  );
}
