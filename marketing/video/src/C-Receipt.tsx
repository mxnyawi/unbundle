// Direction C: the receipt. A month of plans and subscriptions prints out. You
// tap your plans, and each one marks the lines it already covers. The doubles
// come off the total, and a stamp lands with what you pay twice. The receipt
// stays to the end, so the close echoes the open.
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, EASE_IN_OUT, EASE_OUT, POP } from "./theme";
import { Chip, LoopBack, Money, Stage, Strike, Tap, Tick, Words, useIn, useT } from "./parts";
import { EndCard } from "./EndCard";
import { RECEIPT, SCENARIOS, pounds } from "./facts";

export const C_SECONDS = 14;
const LOOP = 0.4;

// Which receipt line each plan covers, and what its note says.
const COVERS: Record<string, { by: "sky" | "monzo" | "ee"; note: string }> = {
  Netflix: { by: "sky", note: "In Sky" },
  "Disney+": { by: "sky", note: "In Sky" },
  "Uber One": { by: "monzo", note: "In Monzo Max" },
  "Apple One": { by: "ee", note: "Your EE extra" },
};

const PAPER = { left: 1000, top: 100, width: 720, line: 74 };

export const Receipt = () => {
  const { fps } = useVideoConfig();
  return (
    <>
      <Scene />
      <LoopBack at={Math.round((C_SECONDS - LOOP) * fps)} dur={Math.round(LOOP * fps)}>
        <Scene />
      </LoopBack>
    </>
  );
};

function Scene() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);

  // Beats, in seconds. The stamp lands at 54%, the year figure, the payoff, at 63%.
  const T = { sub: 1.2, chips: 1.6, sky: 2.6, monzo: 3.8, ee: 5.0, total: 6.2, stamp: 7.6, year: 8.8, end: 10.4, cta: 11.2 };
  const press = { sky: s(T.sky), monzo: s(T.monzo), ee: s(T.ee) };

  // The printer runs from before frame 0, so the first frame already reads as a receipt.
  const printed = interpolate(frame, [-s(1.2), s(0.3)], [0, 1], { easing: EASE_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const out = useT(s(T.end), s(0.2), EASE_IN_OUT);
  const leftSwap = useT(s(T.year), s(0.2), EASE_IN_OUT);
  const yearIn = useIn(s(T.year + 0.1), POP);

  const chips = [
    { key: "sky" as const, label: "Sky Ultimate TV", group: "tv" as const },
    { key: "monzo" as const, label: "Monzo Max", group: "bank" as const },
    { key: "ee" as const, label: "EE Full Works", group: "phone" as const },
  ];
  const chipPos = (i: number) => ({ x: 160, y: 520 + i * 100 });

  return (
    <Stage>
      {/* Left column: the challenge, then the plans you tap */}
      <div style={{ opacity: 1 - out }}>
        <Words
          text="Spot the four you pay twice"
          at={-40}
          style={{ position: "absolute", left: 160, top: 150, width: 760, fontSize: 104, fontWeight: 850, letterSpacing: "-0.04em", lineHeight: 1 }}
          highlight={{ twice: C.twice }}
        />
        <div style={{ opacity: 1 - leftSwap }}>
          <div style={{ position: "absolute", left: 160, top: 420, fontSize: 44, fontWeight: 800, letterSpacing: "-0.02em", opacity: useIn(s(T.sub)) }}>Or tap your plans on unbundle</div>
          {chips.map((c, i) => (
            <div key={c.key} style={{ position: "absolute", left: chipPos(i).x, top: chipPos(i).y }}>
              <Chip label={c.label} group={c.group} at={s(T.chips) + i * 3} pressAt={press[c.key]} size={1.15} />
            </div>
          ))}
        </div>
        {/* The month on the stamp becomes a year here: it counts up from the stamp's figure. */}
        {frame >= s(T.year) && (
          <div style={{ position: "absolute", left: 160, top: 450, width: 800 }}>
            <Words text="Over a year, that's" at={s(T.year)} style={{ fontSize: 52, fontWeight: 800 }} />
            <div style={{ fontSize: 150, fontWeight: 900, letterSpacing: "-0.05em", color: C.twice, lineHeight: 1.05, opacity: Math.min(1, yearIn * 2), transform: `scale(${0.9 + 0.1 * yearIn})`, transformOrigin: "left center" }}>
              <Money from={SCENARIOS.stack.saving} to={SCENARIOS.stack.saving * 12} at={s(T.year + 0.1)} dur={s(0.5)} />
            </div>
            <Words text="paid twice" at={s(T.year + 0.4)} mode="blur" style={{ fontSize: 52, fontWeight: 800 }} />
          </div>
        )}
      </div>
      <Tap path={chips.map((c, i) => ({ x: chipPos(i).x + 140, y: chipPos(i).y + 40, at: press[c.key] }))} />

      {/* The receipt stays through the end card. */}
      <Paper printed={printed} press={press} totalAt={s(T.total)} stampAt={s(T.stamp)} />

      <EndCard at={s(T.end + 0.1)} ctaAt={s(T.cta)} out={0} card={false} />

    </Stage>
  );
}

function Paper({
  printed,
  press,
  totalAt,
  stampAt,
}: {
  printed: number;
  press: Record<"sky" | "monzo" | "ee", number>;
  totalAt: number;
  stampAt: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  const height = 150 + RECEIPT.lines.length * PAPER.line + 210;
  // The stamp hits, and the paper jolts with it.
  const stamp = useIn(stampAt, POP);
  const jolt = interpolate(frame, [stampAt, stampAt + 3, stampAt + 8], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const newTotal = useIn(totalAt + s(0.3));
  return (
    <div style={{ position: "absolute", left: PAPER.left, top: PAPER.top, width: PAPER.width, height: height + 20, overflow: "hidden" }}>
      <div
        style={{
          width: PAPER.width,
          height,
          transform: `translateY(${-(1 - printed) * height}px) rotate(${-1.2 + jolt * 0.8}deg) scale(${1 - jolt * 0.01})`,
          transformOrigin: "50% 0",
          background: C.white,
          boxShadow: "0 1px 0 rgb(25 28 51 / 5%), 0 30px 60px -34px rgb(25 28 51 / 50%)",
          // A torn bottom edge.
          clipPath: `polygon(0 0, 100% 0, 100% calc(100% - 14px), ${Array.from({ length: 24 }, (_, i) => `${100 - (i + 0.5) * (100 / 24)}% ${i % 2 ? "calc(100% - 14px)" : "100%"}`).join(", ")}, 0 calc(100% - 14px))`,
          padding: "44px 52px",
          boxSizing: "border-box",
          position: "relative",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 30, fontWeight: 700, color: C.muted }}>
          <span>Every month</span>
          <span>£</span>
        </div>
        <div style={{ borderTop: `3px dashed ${C.line}`, margin: "22px 0 8px" }} />
        {RECEIPT.lines.map(([name, pence]) => {
          const cover = COVERS[name];
          return <Line key={name} name={name} pence={pence} markAt={cover ? press[cover.by] + 5 : undefined} note={cover?.note} />;
        })}
        <div style={{ borderTop: `3px dashed ${C.line}`, margin: "14px 0 18px" }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 46, fontWeight: 900, letterSpacing: "-0.02em" }}>
          <span>Total</span>
          <span style={{ fontVariantNumeric: "tabular-nums", color: frame >= totalAt ? C.muted : C.ink }}>
            {frame >= totalAt ? <Strike at={totalAt} color={C.twice}>{pounds(RECEIPT.total)}</Strike> : pounds(RECEIPT.total)}
          </span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 10, fontSize: 40, fontWeight: 850, color: C.win, opacity: newTotal, transform: `translateY(${(1 - newTotal) * 12}px)` }}>
          <span>Without the doubles</span>
          <Money from={RECEIPT.total} to={RECEIPT.without} at={totalAt + s(0.3)} dur={s(0.5)} />
        </div>

        {/* The stamp */}
        {frame >= stampAt && (
          <div
            style={{
              position: "absolute",
              left: 150,
              top: 40,
              padding: "22px 40px 26px",
              border: `7px solid ${C.twice}`,
              borderRadius: 26,
              color: C.twice,
              background: "rgb(255 255 255 / 88%)",
              textAlign: "center",
              opacity: Math.min(1, stamp * 2),
              transform: `rotate(-8deg) scale(${1.5 - 0.5 * stamp})`,
            }}
          >
            <div style={{ fontSize: 120, fontWeight: 900, letterSpacing: "-0.05em", lineHeight: 1 }}>{pounds(SCENARIOS.stack.saving)}</div>
            <div style={{ fontSize: 40, fontWeight: 850, marginTop: 6 }}>a month, paid twice</div>
          </div>
        )}
      </div>
    </div>
  );
}

/** One receipt line. When a plan covers it, a highlighter sweeps it and the price is struck. */
function Line({ name, pence, markAt, note }: { name: string; pence: number; markAt?: number; note?: string }) {
  const frame = useCurrentFrame();
  const sweep = useT(markAt ?? 1e6, 7, EASE_OUT);
  const tag = useIn((markAt ?? 1e6) + 4, POP);
  const marked = markAt != null && frame >= markAt;
  return (
    <div style={{ position: "relative", height: PAPER.line, display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 40, fontWeight: 750 }}>
      <div style={{ position: "absolute", left: -14, right: -14, top: 8, bottom: 8, borderRadius: 12, background: C.twiceSoft, transform: `scaleX(${sweep})`, transformOrigin: "left center" }} />
      <span style={{ position: "relative" }}>{name}</span>
      <span style={{ position: "relative", display: "flex", alignItems: "center", gap: 16 }}>
        {marked && note && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              height: 46,
              padding: "0 16px",
              borderRadius: 12,
              background: C.winSoft,
              color: C.win,
              fontSize: 28,
              fontWeight: 800,
              opacity: Math.min(1, tag * 1.5),
              transform: `scale(${0.85 + 0.15 * tag})`,
            }}
          >
            <Tick size={24} />
            {note}
          </span>
        )}
        <span style={{ fontVariantNumeric: "tabular-nums", color: marked ? C.twice : C.ink }}>
          {marked ? <Strike at={(markAt ?? 0) + 3} color={C.twice}>{pounds(pence)}</Strike> : pounds(pence)}
        </span>
      </span>
    </div>
  );
}
