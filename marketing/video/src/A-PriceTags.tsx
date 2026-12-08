// Direction A: price tags. Modelled on the reference tweet: a grid of things
// you pay for, each with a price tag. You tap your plans, the tags they cover
// flip to "included", and the doubles gather into one card: what you pay twice.
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, EASE_IN_OUT, POP } from "./theme";
import { Chip, LoopBack, Money, Stage, Tag, Tap, Words, useIn, useT } from "./parts";
import { EndCard } from "./EndCard";
import { PRICES, SCENARIOS, pounds } from "./facts";

export const A_SECONDS = 14.5;
const LOOP = 0.4;

type Tile = { id: keyof typeof PRICES; name: string; flip?: { at: number; back: string } };

// Grid geometry (1920 × 1080). Tiles sit in a 3 × 2 grid inside the safe margins.
const GRID = { left: 160, top: 290, w: 514, h: 250, gap: 28 };
const slot = (i: number) => ({ x: GRID.left + (i % 3) * (GRID.w + GRID.gap), y: GRID.top + Math.floor(i / 3) * (GRID.h + GRID.gap) });

export const PriceTags = () => {
  const { fps } = useVideoConfig();
  return (
    <>
      <Scene />
      <LoopBack at={Math.round((A_SECONDS - LOOP) * fps)} dur={Math.round(LOOP * fps)}>
        <Scene />
      </LoopBack>
    </>
  );
};

function Scene() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);

  // Beats, in seconds. Reveal at 18%; the year figure, the payoff, at 62%.
  const T = { chips: 1.3, sky: 2.6, monzo: 3.5, ee: 4.4, payoff: 5.8, caption: 6.3, merge: 7.4, year: 9.0, end: 10.8, cta: 11.6 };

  const tiles: Tile[] = [
    { id: "netflix", name: "Netflix", flip: { at: s(T.sky + 0.15), back: "In Sky" } },
    { id: "disney-plus", name: "Disney+", flip: { at: s(T.sky + 0.27), back: "In Sky" } },
    { id: "apple-one", name: "Apple One", flip: { at: s(T.ee + 0.15), back: "Your EE extra" } },
    { id: "uber-one", name: "Uber One", flip: { at: s(T.monzo + 0.15), back: "In Monzo Max" } },
    { id: "amazon-prime", name: "Amazon Prime" },
    { id: "xbox-game-pass-ultimate", name: "Game Pass Ultimate" },
  ];
  const total = tiles.reduce((n, t) => n + PRICES[t.id], 0);
  const twice = SCENARIOS.stack.saving;
  const lit = tiles.map((t, i) => ({ t, i })).filter(({ t }) => t.flip);

  // Exits are shorter than entrances (0.2 s against about 0.4 s).
  const chromeOut = useT(s(T.payoff), s(0.2), EASE_IN_OUT);
  const chrome = 1 - chromeOut;
  const fly = useT(s(T.payoff + 0.1), s(0.55), EASE_IN_OUT);
  const merge = useT(s(T.merge), s(0.35), EASE_IN_OUT);
  const card = useIn(s(T.merge + 0.15), POP);
  const cardOut = useT(s(T.end), s(0.2), EASE_IN_OUT);

  const headline = frame < s(T.sky + 0.15) ? { text: "What do these cost you?", at: -40 } : { text: "Some are already included", at: s(T.sky + 0.15) };
  const chipLabel = useIn(s(T.chips - 0.3));

  const steps = [
    { at: s(T.sky + 0.25), to: PRICES.netflix + PRICES["disney-plus"] },
    { at: s(T.monzo + 0.25), to: PRICES.netflix + PRICES["disney-plus"] + PRICES["uber-one"] },
    { at: s(T.ee + 0.25), to: twice },
  ];
  const reached = steps.filter((st) => frame >= st.at);
  const cur = reached[reached.length - 1];
  const prev = reached.length > 1 ? reached[reached.length - 2]!.to : 0;

  // The plans row: what you tap, named with the product.
  const chipY = 870;
  const chips = [
    { label: "Sky Ultimate TV", group: "tv" as const, x: 780, press: s(T.sky) },
    { label: "Monzo Max", group: "bank" as const, x: 1100, press: s(T.monzo) },
    { label: "EE Full Works", group: "phone" as const, x: 1350, press: s(T.ee) },
  ];

  return (
    <Stage>
      {/* Headline and running total */}
      <div style={{ position: "absolute", left: 160, top: 100, right: 160, display: "flex", justifyContent: "space-between", alignItems: "flex-start", opacity: chrome }}>
        <Words key={headline.text} text={headline.text} at={headline.at} style={{ fontSize: 88, fontWeight: 850, letterSpacing: "-0.035em", maxWidth: 1150, lineHeight: 1 }} />
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 30, fontWeight: 700, color: cur ? C.twice : C.muted }}>{cur ? "You pay twice" : "You pay"}</div>
          <div style={{ fontSize: 76, fontWeight: 900, letterSpacing: "-0.04em", color: cur ? C.twice : C.ink, lineHeight: 1.05 }}>
            {cur ? <Money key={cur.at} from={prev} to={cur.to} at={cur.at} dur={s(0.4)} /> : <Money to={total} at={-s(1)} dur={s(0.9)} />}
          </div>
        </div>
      </div>

      {/* Tiles. The four doubles gather into a 2 × 2 block, then into one card. */}
      {tiles.map((t, i) => {
        const from = slot(i);
        const k = lit.findIndex((l) => l.i === i);
        if (k === -1) {
          return <TileCard key={t.id} tile={t} tagAt={i * 2 - 14} price={PRICES[t.id]} x={from.x} y={from.y} scale={1} opacity={chrome} />;
        }
        // 0.95 scale keeps every word at 28 px or more.
        const sc = 0.95;
        const blockW = 2 * GRID.w * sc + 24;
        const to = { x: (1920 - blockW) / 2 + (k % 2) * (GRID.w * sc + 24), y: 150 + Math.floor(k / 2) * (GRID.h * sc + 24) };
        const centre = { x: 960 - (GRID.w * sc) / 2, y: 420 };
        let x = from.x + (to.x - from.x) * fly;
        let y = from.y + (to.y - from.y) * fly;
        x += (centre.x - x) * merge;
        y += (centre.y - y) * merge;
        const scale = 1 + (sc - 1) * fly - merge * 0.3;
        return (
          <TileCard
            key={t.id}
            tile={t}
            tagAt={i * 2 - 14}
            backAt={s(T.payoff + 0.2) + k * 3}
            price={PRICES[t.id]}
            x={x}
            y={y}
            scale={scale}
            opacity={1 - merge}
          />
        );
      })}

      {/* What the block means, held long enough to read. */}
      <AbsoluteFill style={{ opacity: fly * (1 - merge) }}>
        <div style={{ position: "absolute", top: 700, width: "100%", textAlign: "center", fontSize: 64, fontWeight: 850, letterSpacing: "-0.03em", color: C.twice }}>
          <Words text="Paid twice" at={s(T.caption)} mode="blur" style={{ justifyContent: "center" }} />
        </div>
      </AbsoluteFill>

      {/* The card the doubles gather into: what you pay twice, a month then a year. */}
      {frame >= s(T.merge) && (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: Math.min(1, card * 2) * (1 - cardOut) }}>
          <div
            style={{
              width: 1080,
              padding: "56px 0 64px",
              borderRadius: 48,
              background: C.white,
              boxShadow: `inset 0 0 0 6px ${C.twice}, 0 30px 60px -30px rgb(25 28 51 / 45%)`,
              textAlign: "center",
              transform: `scale(${0.55 + 0.45 * card})`,
            }}
          >
            <div style={{ fontSize: 220, fontWeight: 900, letterSpacing: "-0.05em", color: C.twice, lineHeight: 1 }}>
              {frame < s(T.year) ? pounds(twice) : <Money from={twice} to={twice * 12} at={s(T.year)} dur={s(0.5)} />}
            </div>
            <Words
              key={frame < s(T.year) ? "m" : "y"}
              text={frame < s(T.year) ? "a month, paid twice" : "a year, paid twice"}
              at={frame < s(T.year) ? s(T.merge + 0.3) : s(T.year)}
              style={{ fontSize: 60, fontWeight: 800, justifyContent: "center", marginTop: 14 }}
            />
          </div>
        </AbsoluteFill>
      )}

      {/* The plans you tap, named with the product */}
      <div style={{ opacity: chrome }}>
        <div style={{ position: "absolute", left: 160, top: chipY + 8, fontSize: 44, fontWeight: 800, letterSpacing: "-0.02em", opacity: chipLabel, transform: `translateX(${(1 - chipLabel) * -20}px)` }}>
          Tap your plans on unbundle
        </div>
        {chips.map((c, i) => (
          <div key={c.label} style={{ position: "absolute", left: c.x, top: chipY }}>
            <Chip label={c.label} group={c.group} at={s(T.chips) + i * 3} pressAt={c.press} />
          </div>
        ))}
      </div>
      <Tap path={chips.map((c) => ({ x: c.x + 120, y: chipY + 36, at: c.press }))} />

      <EndCard at={s(T.end)} ctaAt={s(T.cta)} out={0} />
    </Stage>
  );
}

function TileCard({
  tile,
  tagAt,
  backAt,
  price,
  x,
  y,
  scale,
  opacity,
}: {
  tile: Tile;
  tagAt: number;
  backAt?: number;
  price: number;
  x: number;
  y: number;
  scale: number;
  opacity: number;
}) {
  const frame = useCurrentFrame();
  const tagIn = useIn(tagAt, POP);
  const lit = tile.flip != null && frame >= tile.flip.at;
  const ring = tile.flip ? interpolate(frame, [tile.flip.at, tile.flip.at + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: GRID.w,
        height: GRID.h,
        transform: `scale(${scale})`,
        transformOrigin: "top left",
        opacity,
        borderRadius: 32,
        background: C.white,
        padding: "34px 36px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxShadow: lit
          ? `inset 0 0 0 ${3.5 * ring}px ${C.twice}, 0 18px 40px -24px rgb(25 28 51 / 40%)`
          : "0 1px 0 rgb(25 28 51 / 5%), 0 18px 40px -24px rgb(25 28 51 / 40%)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: tile.name.length > 14 ? 42 : 50, fontWeight: 850, letterSpacing: "-0.03em" }}>{tile.name}</div>
        {lit && <div style={{ fontSize: 28, fontWeight: 800, color: C.twice, opacity: ring, whiteSpace: "nowrap" }}>twice</div>}
      </div>
      <div style={{ opacity: Math.min(1, tagIn * 1.5), transform: `translateY(${(1 - tagIn) * -24}px)` }}>
        <Tag pence={price} flipAt={tile.flip?.at} backAt={backAt} back={tile.flip?.back ?? ""} size={1.35} />
      </div>
    </div>
  );
}
