// Short 1, "Shake it out". A TV plan and a bank account are shaken until
// everything inside falls out. What you pay for separately lands on the same
// pile. The floor goes, and only the doubles are left: they find each other.
import { useVideoConfig } from "remotion";
import { C } from "../theme";
import { H, MONZO_OUT, SHAKE as S, SKY_OUT, SUB, W } from "./beats";
import { AppWindow, EASE_DRAWER, EASE_IN_OUT, End, Finger, Frame, GROUND, Lines, Pill, Rolling, clamp, latch, mix, ramp, ring, spring, useSec } from "./lib";
import pile from "./generated/pile.json";
import map from "../../public/shorts/map.json";
import { Img, staticFile } from "remotion";

type Item = { label: string; price?: string; from: "tv" | "bank" | "own"; at: number; w: number; h: number; poses: number[][] };
const ITEMS = pile.items as Item[];
/** The three doubles: what the plan includes, and the one you pay for. */
const TWINS = ["Netflix", "Disney+", "Uber One"].map((label) => [ITEMS.findIndex((i) => i.label === label && !i.price), ITEMS.findIndex((i) => i.label === label && !!i.price)] as const);
const ROW = [640, 860, 1080];

/** A plan being shaken: every time something falls out, it jerks. */
function Plan({ label, bg, outs, enter, leave, from }: { label: string; bg: string; outs: number[]; enter: number; leave: number; from: -1 | 1 }) {
  const t = useSec();
  if (t < enter - 0.3 || t > leave + 0.4) return null;
  const inn = enter <= 0 ? 1 : spring(t, enter - 0.12, 20, 0.72);
  const gone = ramp(t, leave, 0.32, EASE_IN_OUT);
  const jerk = outs.reduce((s, o, i) => s + ring(t, o - 0.09, 7.5, 0.13) * (i % 2 ? 1 : -1), 0);
  const kick = outs.reduce((s, o) => s + Math.max(0, ring(t, o - 0.07, 3.4, 0.09)), 0);
  const x = 540 + (1 - inn) * 900 * from - gone * 1000 * from + jerk * 46;
  const y = 575 - kick * 44;
  const empty = ramp(t, outs[outs.length - 1]!, 0.3);
  return (
    <div style={{ position: "absolute", zIndex: 5, left: x, top: y, transform: `translate(-50%,-50%) rotate(${jerk * 9 + (1 - inn) * 14 * from}deg) scale(${1 + kick * 0.05 - empty * 0.06},${1 - kick * 0.07 - empty * 0.06})`, height: 196, padding: "0 78px", display: "flex", alignItems: "center", borderRadius: 999, background: bg, fontSize: 90, fontWeight: 850, letterSpacing: "-0.04em", whiteSpace: "nowrap", boxShadow: `inset 0 0 0 5px ${C.ink}, inset 0 -12px 0 5px rgb(25 28 51 / 8%), 0 34px 50px -28px rgb(25 28 51 / 60%)` }}>
      {label}
    </div>
  );
}

function Pile() {
  const t = useSec();
  if (t >= S.clap[2]! + 0.02 + 10) return null;
  const f = Math.min(Math.round(t * SUB), Math.round(S.freeze * SUB));
  const glowing = (i: number) => TWINS.findIndex((p) => p.includes(i));
  return (
    <>
      {ITEMS.map((it, i) => {
        const k = f - Math.round(it.at * SUB);
        if (k < 0) return null;
        const [x0, y0, a0] = it.poses[Math.min(k, it.poses.length - 1)]!;
        const tw = glowing(i);
        let x = x0!, y = y0!, a = a0!;
        let dim = 0;
        let glow = 0;
        if (tw < 0) {
          // Not a double: steps back at the freeze, then falls with the floor.
          dim = ramp(t, S.glow[0]!, 0.35);
          const d = Math.max(0, t - S.drop - (1500 - y0!) * 0.00012);
          y += 0.5 * 7200 * d * d;
          a += d * d * (i % 2 ? 2.4 : -2.4);
        } else {
          glow = ramp(t, S.glow[tw]!, 0.14);
          const pop = ring(t, S.glow[tw]!, 4.2, 0.1);
          const right = !!it.price;
          // Lift to its row, then hold apart, then meet on the beat.
          const lift = ramp(t, S.drop - 0.05 + tw * 0.05, 0.5, EASE_DRAWER);
          const other = ITEMS[TWINS[tw]![right ? 0 : 1]]!;
          const total = it.w + other.w;
          const meet = right ? 540 + total / 2 - it.w / 2 : 540 - total / 2 + it.w / 2;
          const apart = meet + (right ? 1 : -1) * Math.min(120, (1040 - total) / 2);
          const c = S.clap[tw]!;
          const back = ramp(t, c - 0.2, 0.12) * 26;
          const close = clamp((t - (c - 0.09)) / 0.09) ** 2;
          const rowX = mix(apart + (right ? back : -back), meet, close);
          x = mix(x, rowX, lift);
          y = mix(y, ROW[tw]!, lift) - pop * 14;
          a = mix(a, 0, lift);
        }
        const done = tw >= 0 && latch(t) >= S.clap[tw]! + 0.05;
        if (done || y > H + 200) return null;
        return (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: it.w, height: it.h, marginLeft: -it.w / 2, marginTop: -it.h / 2, transform: `rotate(${a}rad)`, opacity: 1 - dim * 0.62, zIndex: tw >= 0 && t > S.glow[0]! ? 3 : 1 }}>
            <Pill label={it.label} price={it.price} bg={GROUND[it.from]} ring={glow} style={{ width: "100%" }} />
          </div>
        );
      })}
      {TWINS.map(([a], i) => {
        const c = S.clap[i]!;
        if (latch(t) < c + 0.05 || t > S.sum + 0.3) return null;
        const it = ITEMS[a]!;
        const price = ITEMS[TWINS[i]![1]]!.price!;
        const squash = ring(t, c, 5, 0.09);
        // All three are pulled into the one figure.
        const go = ramp(t, S.sum - 0.2 + i * 0.03, 0.26, EASE_IN_OUT);
        return (
          <div key={it.label} style={{ position: "absolute", left: 540, top: mix(ROW[i]!, 860, go), transform: `translate(-50%,-50%) scale(${(1 + squash * 0.07) * (1 - go * 0.75)},${(1 - squash * 0.1) * (1 - go * 0.75)})`, opacity: 1 - clamp((go - 0.6) / 0.4), zIndex: 4 }}>
            <Pill label={`${it.label}, twice`} price={price} bg={C.white} ring={1} size={60} h={140} style={{ gap: 34 }} />
          </div>
        );
      })}
    </>
  );
}

/** The tray everything lands in. Its floor drops away. */
function Tray() {
  const t = useSec();
  const go = Math.max(0, t - S.drop);
  if (go > 0.6) return null;
  return <div style={{ position: "absolute", left: 40, right: 40, top: 760 + 0.5 * 9000 * go * go, height: 824, borderRadius: 72, background: "#e7e2f6" }} />;
}

function Sum() {
  const t = useSec();
  if (t < S.sum - 0.05 || t > S.app + 0.3) return null;
  const p = spring(t, S.sum - 0.03, 24, 0.7);
  const yearly = latch(t) >= S.year;
  const out = ramp(t, S.app + 0.04, 0.1);
  const word = yearly ? "a year" : "a month";
  const w = ramp(t, yearly ? S.year : S.sum + 0.1, 0.15);
  const punch = ring(t, S.year, 3.2, 0.1);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 860, textAlign: "center", transform: `translateY(-50%) scale(${(0.6 + 0.4 * p) * (1 + punch * 0.05)})`, opacity: clamp(p * 3) * (1 - out) }}>
      {yearly ? <Rolling from="£19.97" to="£239.64" at={S.year} dur={0.62} size={250} /> : <Rolling from="£00.00" to="£19.97" at={S.sum - 0.02} dur={0.62} size={290} />}
      <div style={{ fontSize: 84, fontWeight: 800, letterSpacing: "-0.035em", marginTop: 6, opacity: w }}>{word}</div>
    </div>
  );
}

function App() {
  const t = useSec();
  if (t < S.app - 0.1 || t > S.end) return null;
  const up = ramp(t, S.app - 0.08, 0.42, EASE_DRAWER);
  const n = S.taps.filter((x) => latch(t) >= x).length;
  const TOP = 268;
  const scroll = TOP + 372 * ramp(t, S.scroll, 0.4, EASE_IN_OUT);
  const k = 880 / 390;
  const pt = (i: number) => {
    const r = map[`tap${i}` as "tap0"];
    return { x: 100 + (r.x + r.w / 2) * k, y: 440 + (r.y + r.h / 2 - (i < 2 ? TOP : TOP + 372)) * k, at: S.taps[i]! };
  };
  const dip = ring(t, S.taps[Math.max(0, n - 1)]!, 5, 0.07);
  return (
    <div style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - up) * 1500}px)` }}>
      <AppWindow src={`pick-${n}.png`} scroll={scroll}>
        <Img src={staticFile(`shorts/bar-${n}.png`)} style={{ position: "absolute", left: 12 * k, bottom: 26, width: 366 * k, transform: `scale(${1 + dip * 0.02})` }} />
      </AppWindow>
      <Finger from={S.app + 0.12} path={[0, 1, 2, 3, 4].map(pt)} />
    </div>
  );
}

export const Shake = () => {
  const t = useSec();
  const { width } = useVideoConfig();
  return (
    <Frame>
      <div style={{ position: "absolute", width: W, height: H, transform: `scale(${width / W})`, transformOrigin: "0 0" }}>
        {t < S.end && (
          <>
            <Tray />
            <Pile />
            <Plan label="Sky Ultimate TV" bg={C.tv} outs={SKY_OUT} enter={0} leave={S.bank - 0.3} from={1} />
            <Plan label="Monzo Max" bg={C.bank} outs={MONZO_OUT} enter={S.bank} leave={S.count - 0.1} from={-1} />
            <Sum />
            <App />
            <Lines
              lines={[
                { at: 0, until: S.bank - 0.1, text: "Shake your TV plan" },
                { at: S.bank - 0.1, until: S.count, text: "Then your bank account" },
                { at: S.count, until: S.paid[0]! - 0.35, text: "13 things, already yours", hl: "13", hlColor: C.win },
                { at: S.paid[0]! - 0.35, until: S.freeze, text: "Now what you pay for" },
                { at: S.freeze, until: S.clap[0]! - 0.1, text: "Spot the doubles", hl: "doubles" },
                { at: S.clap[0]! - 0.1, until: S.app, text: "You pay for these twice", hl: "twice" },
                { at: S.app, until: S.end, text: "Tap what you pay for" },
              ]}
            />
          </>
        )}
        <End at={S.end} line={"What do you\npay for twice?"} hl="twice" fine="Cheapest tier of each, checked 25 December 2026." />
      </div>
    </Frame>
  );
};
