// The closing card every direction ends on: the promise, one call to action,
// the app's answer, and the small print.
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { C, POP } from "./theme";
import { AnswerCard, Words, useIn } from "./parts";
import { DATE_CHECKED } from "./facts";

/** The answer panel sits at this spot, so a direction can keep its own card there. */
export const CARD_SPOT = { right: 160, top: 150, width: 800 } as const;

export function EndCard({ at, ctaAt, out, card = true }: { at: number; ctaAt: number; out: number; card?: boolean }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  const cta = useIn(ctaAt, POP);
  const fine = useIn(ctaAt + s(0.5));
  if (frame < at) return null;
  return (
    <AbsoluteFill style={{ opacity: 1 - out }}>
      <div style={{ position: "absolute", left: 160, top: 170, width: 680 }}>
        <Words text="Tap your plans" at={at + 2} style={{ fontSize: 96, fontWeight: 850, letterSpacing: "-0.04em", lineHeight: 1 }} />
        <Words text="See what you pay twice" at={at + s(0.3)} style={{ fontSize: 96, fontWeight: 850, letterSpacing: "-0.04em", lineHeight: 1, marginTop: 6 }} highlight={{ twice: C.twice }} />
        <div
          style={{
            marginTop: 56,
            display: "inline-flex",
            alignItems: "center",
            height: 96,
            padding: "0 48px",
            borderRadius: 999,
            background: C.ink,
            color: C.white,
            fontSize: 44,
            fontWeight: 800,
            opacity: Math.min(1, cta * 1.5),
            transform: `scale(${0.9 + cta * 0.1})`,
            transformOrigin: "left center",
          }}
        >
          Free at unbundle.uk
        </div>
        <Words text="No sign-up and no bank login" at={ctaAt + s(0.25)} mode="blur" stagger={2} style={{ fontSize: 34, fontWeight: 600, color: C.muted, marginTop: 26 }} />
      </div>
      {card && <AnswerCard at={at + s(0.15)} width={800} style={{ position: "absolute", right: 160, top: 150 }} />}
      <div style={{ position: "absolute", left: 160, width: 760, bottom: 100, fontSize: 28, color: C.muted, opacity: fine }}>
        Netflix and Disney+ on Sky come with adverts. Prices checked {DATE_CHECKED}.
      </div>
    </AbsoluteFill>
  );
}
