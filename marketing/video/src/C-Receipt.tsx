// Direction C: the receipt. A month of plans and subscriptions prints out. You
// tap your plans, and each one marks the lines it already covers. The doubles
// come off the total, and a stamp lands with what you pay twice.
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, EASE_IN_OUT, EASE_OUT, POP } from "./theme";
import { Chip, Money, Stage, Strike, Tap, Tick, Words, useIn, useT } from "./parts";
import { EndCard } from "./EndCard";
import { RECEIPT, SCENARIOS, pounds } from "./facts";

export const C_SECONDS = 13.6;

// Which receipt line each plan covers, and what its note says.
const COVERS: Record<string, { by: "sky" | "monzo" | "ee"; note: string }> = {
  Netflix: { by: "sky", note: "In Sky" },
  "Disney+": { by: "sky", note: "In Sky" },
  "Uber One": { by: "monzo", note: "In Monzo Max" },
  "Apple One": { by: "ee", note: "Your EE extra" },
};

const PAPER = { left: 1000, top: 70, width: 720, line: 74 };

export function Receipt() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);

  // Beats, in seconds. The stamp lands at 51%, the year figure at 60%.
  const T = { sub: 1.2, chips: 1.6, sky: 2.6, monzo: 3.6, ee: 4.6, total: 5.6, stamp: 7.0, year: 8.2, end: 9.6, cta: 10.6, loop: C_SECONDS - 0.4 };
  const press = { sky: s(T.sky), monzo: s(T.monzo), ee: s(T.ee) };

  // The printer runs from before frame 0, so the first frame already reads as a receipt.
  const printedAt = (f: number) => interpolate(f, [-s(0.3), s(0.9)], [0, 1], { easing: EASE_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const out = useT(s(T.end), s(0.3), EASE_IN_OUT);
  const loop = useT(s(T.loop), s(0.4), EASE_OUT);
  const leftSwap = useT(s(T.year), s(0.2), EASE_IN_OUT);
  const yearIn = useIn(s(T.year + 0.1), POP);

  const chips = [
    { key: "sky" as const, label: "Sky Ultimate TV", group: "tv" as const },
    { key: "monzo" as const, label: "Monzo Max", group: "bank" as const },
    { key: "ee" as const, label: "EE Full Works", group: "phone" as const },
  ];
  const chipPos = (i: number) => ({ x: 160, y: 500 + i * 100 });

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
          <div style={{ position: "absolute", left: 160, top: 440, fontSize: 30, fontWeight: 700, color: C.muted, opacity: useIn(s(T.sub)) }}>Or tap your plans on unbundle</div>
          {chips.map((c, i) => (
            <div key={c.key} style={{ position: "absolute", left: chipPos(i).x, top: chipPos(i).y }}>
              <Chip label={c.label} group={c.group} at={s(T.chips) + i * 3} pressAt={press[c.key]} size={1.15} />
            </div>
          ))}
        </div>
        <div style={{ position: "absolute", left: 160, top: 470, width: 760, opacity: Math.min(1, yearIn * 1.5), transform: `translateY(${(1 - yearIn) * 30}px)` }}>
          <div style={{ fontSize: 44, fontWeight: 800 }}>That's</div>
          <div style={{ fontSize: 150, fontWeight: 900, letterSpacing: "-0.05em", color: C.twice, lineHeight: 1 }}>
            <Money from={SCENARIOS.stack.saving} to={SCENARIOS.stack.saving * 12} at={s(T.year + 0.1)} dur={s(0.5)} />
          </div>
          <div style={{ fontSize: 52, fontWeight: 800 }}>a year, paid twice</div>
        </div>
      </div>
      <Tap path={chips.map((c, i) => ({ x: chipPos(i).x + 140, y: chipPos(i).y + 40, at: press[c.key] }))} />

      {/* The receipt. It slides off to the right for the end card. */}
      <div style={{ transform: `translateX(${out * 1000}px)` }}>
        <Paper printed={printedAt(frame)} press={press} totalAt={s(T.total)} stampAt={s(T.stamp)} live />
      </div>

      <EndCard at={s(T.end + 0.1)} ctaAt={s(T.cta)} out={loop} />

      {/* The opening comes back over the last 0.4 s, so the post loops. */}
      {frame >= s(T.loop) && (
        <AbsoluteFill style={{ opacity: loop }}>
          <Stage>
            <Words text="Spot the four you pay twice" at={-40} style={{ position: "absolute", left: 160, top: 150, width: 760, fontSize: 104, fontWeight: 850, letterSpacing: "-0.04em", lineHeight: 1 }} highlight={{ twice: C.twice }} />
            <Paper printed={printedAt(0)} press={{ sky: 1e6, monzo: 1e6, ee: 1e6 }} totalAt={1e6} stampAt={1e6} live={false} />
          </Stage>
        </AbsoluteFill>
      )}
    </Stage>
  );
}

function Paper({
  printed,
  press,
  totalAt,
  stampAt,
  live,
}: {
  printed: number;
  press: Record<"sky" | "monzo" | "ee", number>;
  totalAt: number;
  stampAt: number;
  live: boolean;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  const height = 150 + RECEIPT.lines.length * PAPER.line + 210;
  // The stamp hits, and the paper jolts with it.
  const stamp = useIn(stampAt, POP);
  const jolt = live ? interpolate(frame, [stampAt, stampAt + 3, stampAt + 8], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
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
