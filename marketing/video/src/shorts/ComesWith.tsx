// Short 2, "Comes with". One sentence, two reels: a plan on top, what it
// includes below. "comes with" never moves. Every pair it stops on is an
// inclusion in the live catalogue (shorts/verify.ts checks each one).
import { Easing, useVideoConfig } from "remotion";
import { C } from "../theme";
import { H, REELS as R, W, type Stop } from "./beats";
import { AppWindow, EASE_DRAWER, EASE_IN_OUT, Frame, GROUND, Lines, Rolling, clamp, latch, mix, ramp, ring, spring, useSec } from "./lib";

const TOP = { y: 470, h: 330 };
const MID = 885;
const BOTTOM = { y: 970, h: 330 };
const STEP = 270;
/** How far everything moves up to make room for the third reel. */
const UP = 230;

/** Names that blur past between stops: all real, none ever readable next to a claim. */
const PLANS = ["Virgin Media Entertainment", "NatWest Reward Platinum", "EE All Rounder", "Chase Protect", "O2 Ultimate plan", "BT TV Entertainment", "Nationwide FlexPlus", "Vodafone Entertainment", "Amex Platinum Card"];
// What passes below is always something that kind of plan really does include,
// so even a paused frame, mid-spin, says nothing false.
const BANK = ["Travel insurance", "Railcard", "Phone insurance", "Greggs treat", "Breakdown cover", "tastecard", "Vue cinema ticket"];
const PHONE = ["HBO Max", "Netflix"];
const TV = ["discovery+", "HBO Max", "NOW Entertainment", "hayu"];
const PERKS = [BANK, PHONE, TV, BANK, TV];

type Leg = Stop & { index: number; from: number };
type Strip = { names: string[]; legs: Leg[] };
/** Lay the stops out on one long strip, with `fill` names between each. */
function strip(stops: (Stop & { from: number })[], fillers: string[][], lead: number): Strip {
  const names: string[] = [];
  const legs: Leg[] = [];
  let f = 0;
  let filler = fillers[0]!;
  const push = (n: number) => { for (let i = 0; i < n; i++) names.push(filler[f++ % filler.length]!); };
  push(lead);
  for (const [i, s] of stops.entries()) {
    filler = fillers[i % fillers.length]!;
    if (legs.length) push(Math.max(2, Math.round((s.at - s.from) * 11)));
    legs.push({ ...s, index: names.length });
    names.push(s.text);
  }
  push(2);
  return { names, legs };
}
/** Runs fast, brakes hard, rocks a little past and seats. */
const SEAT = Easing.bezier(0.3, 0.55, 0.3, 1);
function place({ legs }: Strip, t: number) {
  let pos = legs[0]!.at < 0 ? legs[0]!.index : 0;
  for (let i = 0; i < legs.length; i++) {
    const l = legs[i]!;
    if (l.at < 0 || t < l.from) continue;
    const a = i ? legs[i - 1]!.index : 0;
    pos = mix(a, l.index, SEAT(clamp((t - l.from) / (l.at - l.from)))) + ring(t, l.at, 5.5, 0.07) * 0.09;
  }
  return pos;
}

const TURN = 0.4;
const planStops = R.plan.map((s) => ({ ...s, from: s.at - TURN }));
/** The perk reel lets go no later than the plan reel, so an old answer never sits under a new plan. */
const perkStops = R.perk.map((s, i) => ({ ...s, from: i === 0 ? 0 : planStops.filter((p) => p.at < s.at).at(-1)!.from }));
const planStrip = strip(planStops, [PLANS], 0);
const perkStrip = strip(perkStops, PERKS, 17);
const planEnd = strip([{ at: R.end + 0.32, from: R.end - 0.1, text: "Your plan" }, { at: R.land, from: R.land - 0.5, text: "What's in yours?" }], [PLANS], 5);
const perkEnd = strip([{ at: R.land, from: R.end, text: "unbundle.uk" }], [[...BANK, ...TV]], 20);

function Reel({ data, y, h, dark = 0, seat }: { data: Strip; y: number; h: number; dark?: number; seat: number }) {
  const t = useSec();
  const pos = place(data, t);
  const speed = Math.abs(place(data, t + 1 / 480) - place(data, t - 1 / 480)) * 480 * STEP; // px/s
  const blur = clamp((speed - 500) / 260, 0, 13);
  const id = `reel${y}`;
  const thump = ring(t, seat, 4.5, 0.08);
  return (
    <div style={{ position: "absolute", left: 50, top: y, width: 980, height: h, borderRadius: 70, overflow: "hidden", background: dark ? C.ink : C.white, transform: `scale(${1 + thump * 0.018})`, boxShadow: `0 0 0 5px ${C.ink}, 0 30px 50px -30px rgb(25 28 51 / 55%)` }}>
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <filter id={id} x="-5%" y="-60%" width="110%" height="220%"><feGaussianBlur stdDeviation={`0 ${blur}`} /></filter>
      </svg>
      <div style={{ position: "absolute", inset: 0, perspective: 1100, filter: blur > 0.3 ? `url(#${id})` : undefined }}>
        {data.names.map((name, i) => {
          const d = i - pos;
          if (Math.abs(d) > 1.6) return null;
          return (
            <div key={i} style={{ position: "absolute", left: 0, right: 0, top: h / 2, height: STEP, marginTop: -STEP / 2, display: "flex", alignItems: "center", justifyContent: "center", transform: `translateY(${Math.sin(clamp(d, -1.5, 1.5) * 0.95) * 250}px) rotateX(${-d * 54}deg)`, opacity: clamp(1.25 - Math.abs(d) * 0.85), fontSize: Math.min(122, 1780 / name.length), fontWeight: 850, letterSpacing: "-0.045em", whiteSpace: "nowrap", color: dark ? C.white : C.ink }}>
              {name}
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", inset: 0, borderRadius: 70, boxShadow: `inset 0 46px 40px -34px rgb(25 28 51 / ${dark ? 70 : 24}%), inset 0 -46px 40px -34px rgb(25 28 51 / ${dark ? 70 : 24}%)` }} />
    </div>
  );
}

/** The ground is the plan's colour. It rolls up with the reel. */
function Ground() {
  const t = useSec();
  const layers = planStops.map((s, i) => ({ ...s, top: i === 0 ? 0 : H * (1 - ramp(t, s.from + 0.04, TURN + 0.05, EASE_IN_OUT)) }));
  return (
    <>
      {layers.map((l, i) => (l.top < H && (i === 0 || l.group !== layers[i - 1]!.group) ? <div key={i} style={{ position: "absolute", left: 0, right: 0, top: l.top, height: H, background: GROUND[l.group!] }} /> : null))}
    </>
  );
}

const Middle = ({ text, y, opacity = 1, color = C.ink }: { text: string; y: number; opacity?: number; color?: string }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top: y, transform: "translateY(-50%)", textAlign: "center", fontSize: 80, fontWeight: 750, letterSpacing: "-0.035em", opacity, color }}>{text}</div>
);

function Sentence() {
  const t = useSec();
  // Room for the third reel.
  const up = ramp(t, R.pay - 0.3, 0.34, EASE_IN_OUT) * UP;
  const slam = spring(t, R.pay - 0.1, 30, 0.72);
  const yearly = latch(t) >= R.year;
  const last = (s: Strip) => [...s.legs].reverse().find((l) => t >= l.at)?.at ?? -9;
  return (
    <div style={{ position: "absolute", inset: 0, transform: `translateY(${-up}px)` }}>
      <Reel data={planStrip} y={TOP.y} h={TOP.h} seat={last(planStrip)} />
      <div style={{ position: "absolute", inset: 0, }}>
        <Middle text="comes with" y={MID} />
        <Reel data={perkStrip} y={BOTTOM.y} h={BOTTOM.h} seat={last(perkStrip)} />
        {t > R.pay - 0.1 && (
          <>
            <Middle text="and you pay for it too" y={1385} opacity={ramp(t, R.pay - 0.1, 0.14)} />
            <div style={{ position: "absolute", left: 50, top: 1470, width: 980, height: 300, borderRadius: 70, background: C.twice, boxShadow: `0 0 0 5px ${C.ink}, 0 30px 50px -30px rgb(25 28 51 / 55%)`, transform: `translateY(${(1 - slam) * 700}px)`, display: "flex", alignItems: "center", justifyContent: "center", gap: 30, color: C.white }}>
              {yearly ? <Rolling from="£7.99" to="£95.88" at={R.year} dur={0.55} size={190} color={C.white} /> : <div style={{ fontSize: 190, lineHeight: "190px", fontWeight: 900, letterSpacing: "-0.045em" }}>£7.99</div>}
              <div style={{ fontSize: 68, fontWeight: 800, letterSpacing: "-0.03em", paddingTop: 50 }}>{yearly ? "a year" : "a month"}</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const RUN = Easing.bezier(0.42, 0.08, 0.1, 1);
function List() {
  const t = useSec();
  if (t < R.list - 0.12 || latch(t) >= R.end - 1e-4) return null;
  const go = ramp(t, R.list - 0.12, 0.34, EASE_DRAWER);
  // Hold on the page's question, then run down the list like a reel and brake.
  const run = RUN(clamp((t - R.list - 0.95) / 1.75));
  const speed = Math.abs(run - RUN(clamp((t - 0.004 - R.list - 0.95) / 1.75))) * 3300 * 2.25;
  const y = mix(TOP.y - UP, 440, go);
  return (
    <>
      {/* The site's own ground rolls up over the sum, and the plan reel's window opens into its list. */}
      <div style={{ position: "absolute", left: 0, right: 0, top: H * (1 - ramp(t, R.list - 0.16, 0.34, EASE_IN_OUT)), height: H, background: C.bg }} />
      <svg width="0" height="0" style={{ position: "absolute" }}><filter id="list" x="0" y="-5%" width="100%" height="110%"><feGaussianBlur stdDeviation={`0 ${clamp(speed / 5, 0, 8)}`} /></filter></svg>
      <div style={{ position: "absolute", inset: 0, opacity: clamp((t - R.list + 0.12) / 0.05), filter: speed > 2 ? "url(#list)" : undefined }}>
        <AppWindow src="plans.png" scroll={66 + run * 3300} x={mix(50, 100, go)} w={mix(980, 880, go)} y={y} h={mix(TOP.h, 1070, go)} />
      </div>
    </>
  );
}

function Close() {
  const t = useSec();
  if (latch(t) < R.end - 1e-4) return null;
  const landed = latch(t) >= R.land - 0.12;
  const swap = ramp(t, R.land - 0.12, 0.14);
  return (
    <div style={{ position: "absolute", inset: 0, background: C.bg }}>
      <div style={{ position: "absolute", inset: 0, transform: "translateY(-40px)" }}>
        <Reel data={planEnd} y={TOP.y} h={TOP.h} seat={t < R.land ? R.end + 0.32 : R.land} />
        <Middle text={landed ? "Find out free at" : "comes with"} y={MID} opacity={landed ? swap : 1} />
        <Reel data={perkEnd} y={BOTTOM.y} h={BOTTOM.h} dark={1} seat={R.land} />
        <div style={{ position: "absolute", left: 60, right: 60, top: 1370, textAlign: "center", fontSize: 40, fontWeight: 600, color: "#3f4359", opacity: ramp(t, R.land + 0.35, 0.2) }}>No sign-up, no bank linking.</div>
        <div style={{ position: "absolute", left: 60, right: 60, top: 1480, textAlign: "center", fontSize: 32, fontWeight: 600, color: "#3f4359", opacity: ramp(t, R.land + 0.35, 0.2) }}>Barclays Blue Rewards: £5.00 a month, pay in £800.</div>
      </div>
    </div>
  );
}

export const ComesWith = () => {
  const t = useSec();
  const { width } = useVideoConfig();
  return (
    <Frame>
      <div style={{ position: "absolute", width: W, height: H, transform: `scale(${width / W})`, transformOrigin: "0 0" }}>
        {t < R.end && (
          <>
            <Ground />
            {t < R.list + 0.4 && <Sentence />}
            <List />
            <Lines lines={[{ at: R.list + 0.1, until: R.end, text: "51 UK plans, checked", size: 92 }]} />
          </>
        )}
        <Close />
      </div>
    </Frame>
  );
};
