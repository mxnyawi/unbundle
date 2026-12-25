// Short 3, "Sausage roll". Things are pulled out of one bank card on a string,
// like a magician's handkerchiefs. Then the whole string, one card, and the
// site's own page for it, where paying for one of them as well turns orange.
import { useVideoConfig } from "remotion";
import { C } from "../theme";
import { H, PULL, ROLL as R, W } from "./beats";
import { AppWindow, EASE_DRAWER, EASE_IN_OUT, EASE_OUT, End, Finger, Frame, Lines, clamp, latch, mix, ramp, ring, spring, useSec } from "./lib";
import { Bag, Player, Railcard, SausageRoll as Roll, Ticket } from "./things";
import map from "../../public/shorts/map.json";
import { Easing } from "remotion";

const NAMES = ["A Greggs treat, every week", "A Railcard, every year", "A Vue ticket, every month", "Uber One", "YouTube Premium Lite"];
const SHORT = ["Greggs treat", "Railcard", "Vue cinema ticket", "Uber One", "YouTube Premium Lite"];
const S = 560;
const MID = 820; // where each thing stops
const NEAR = 1.25;
const FAR = 0.38;
const GAP = 1300; // string between two things
const SLOT = 1350; // the card's top edge
/** The whole string, laid out in one view. */
const ALL = [[265, 635], [300, 800], [260, 965], [300, 1130], [265, 1295]] as const;

const YANK = Easing.bezier(0.5, 0, 0.12, 1);
/** Which thing is in the middle, as a number that moves: 1.5 is halfway from the second to the third. */
function reel(t: number) {
  let p = 0;
  for (let i = 1; i < R.items.length; i++) p += YANK(clamp((t - (R.items[i]! - PULL)) / PULL)) + ring(t, R.items[i]!, 3.6, 0.1) * 0.018;
  return p;
}

type Pose = { x: number; y: number; k: number; a: number };
function pose(i: number, t: number): Pose {
  const at = R.items[i]!;
  // Hanging: it swings after each yank, a little less each time.
  const swing = ring(t, Math.max(at, -0.35), 1.15, 0.75);
  const jolt = i === 0 ? ring(t, R.bite, 3, 0.16) * 5 : 0;
  const near = { x: 540 + swing * 26, y: MID + (i - reel(t)) * GAP, k: NEAR, a: swing * (i % 2 ? -9 : 9) + jolt };
  const out = ramp(t, R.back + i * 0.02, R.whole - R.back - 0.1, EASE_DRAWER);
  const far = { x: ALL[i]![0], y: ALL[i]![1], k: FAR, a: (i % 2 ? 5 : -5) + ring(t, R.whole - 0.1, 1.4, 0.5) * (i % 2 ? 6 : -6) };
  let q = { x: mix(near.x, far.x, out), y: mix(near.y, far.y, out), k: mix(near.k, far.k, out), a: mix(near.a, far.a, out) };
  // And back in, last out first.
  const s = clamp((t - (R.slurp - 0.16 + (4 - i) * 0.055)) / 0.2);
  const e = s * s;
  q = { x: mix(q.x, 540, Math.min(1, s * 1.6)), y: mix(q.y, SLOT + 260, e), k: mix(q.k, 0.24, e), a: q.a * (1 - s) };
  return { ...q, a: at > t + 1 && out === 0 ? 0 : q.a };
}

function Things() {
  const t = useSec();
  if (t > R.slurp + 0.3) return null;
  const poses = R.items.map((_, i) => pose(i, t));
  const top = (p: Pose, off = -S * 0.36) => ({ x: p.x + Math.sin((-p.a * Math.PI) / 180) * off * -p.k, y: p.y + off * p.k });
  // The string: in from above, through each thing, down into the slot.
  const gone = clamp((t - R.slurp - 0.1) / 0.18);
  const pts = [{ x: 540, y: mix(Math.min(-200, poses[0]!.y - 900), SLOT + 60, gone * gone) }, ...poses.map((p) => top(p)), { x: 540, y: SLOT + 120 }];
  const wide = ramp(t, R.back, 0.4);
  let d = `M${pts[0]!.x} ${pts[0]!.y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!;
    const m = (b.y - a.y) * 0.5;
    d += ` C${a.x} ${a.y + m} ${b.x} ${b.y - m} ${b.x} ${b.y}`;
  }
  const labels = clamp((t - R.whole + 0.15) / 0.15) * (1 - ramp(t, R.slurp - 0.24, 0.08));
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}><path d={d} fill="none" stroke={C.ink} strokeWidth={mix(9, 6, wide)} strokeLinecap="round" /></svg>
      {poses.map((p, i) => (p.y < -600 || p.y > SLOT + 420 ? null : (
        <div key={i} style={{ position: "absolute", left: p.x - S / 2, top: p.y - S / 2, width: S, height: S, transformOrigin: "50% 14%", transform: `rotate(${p.a}deg) scale(${p.k})` }}>
          {i === 0 && <Roll t={t} bite={R.bite} />}
          {i === 1 && <Railcard t={t} spin={R.spin} />}
          {i === 2 && <Ticket t={t} tear={R.tear} />}
          {i === 3 && <Bag />}
          {i === 4 && <Player t={t} drop={R.items[4]! + 0.72} />}
        </div>
      )))}
      {labels > 0 && SHORT.map((s, i) => (
        <div key={s} style={{ position: "absolute", top: ALL[i]![1] - S * 0.36 * (1 - FAR), left: 440, transform: "translateY(-50%)", fontSize: 54, fontWeight: 800, letterSpacing: "-0.035em", whiteSpace: "nowrap", opacity: labels }}>{s}</div>
      ))}
      {/* What it is, under it, while it is in the middle. */}
      {NAMES.map((n, i) => {
        const from = Math.max(0, R.items[i]! - 0.1);
        const until = (R.items[i + 1] ?? R.back + 0.3) - 0.3;
        if (latch(t) < from || latch(t) >= until) return null;
        const p = i === 0 ? 1 : ramp(t, from, 0.14);
        return <div key={n} style={{ position: "absolute", left: 0, right: 0, top: 1262, transform: `translateY(-50%) translateY(${(1 - p) * 12}px)`, textAlign: "center", fontSize: 62, fontWeight: 750, letterSpacing: "-0.03em", opacity: p }}><span style={{ background: C.bg, padding: "4px 26px", borderRadius: 30 }}>{n}</span></div>;
      })}
    </>
  );
}

const Bank = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={C.ink} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 9.5 12 4l8.5 5.5z" /><path d="M6 10v7M10 10v7M14 10v7M18 10v7M4 20h16" /></svg>
);

/** The card with the slot in its top edge. It becomes the page's own card. */
function Card() {
  const t = useSec();
  if (latch(t) >= R.page + 0.36) return null;
  const pulls = [...R.items.slice(1).map((x) => x - PULL * 0.55), R.slurp + 0.1];
  const give = pulls.reduce((s, x) => s + ring(t, x, 4, 0.1), 0);
  const gulp = [0, 1, 2, 3, 4].reduce((s, i) => s + ring(t, R.slurp + 0.03 + i * 0.055, 6, 0.06), 0);
  const go = ramp(t, R.page - 0.05, 0.33, EASE_DRAWER);
  const k = 880 / 390;
  const x = mix(110, 100 + 23 * k, go), y = mix(SLOT, 440 + 26 * k, go) - give * 12, w = mix(860, 343 * k, go), h = mix(760, 325 * k, go);
  const named = ramp(t, R.whole - 0.35, 0.2);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: mix(64, 50, go), opacity: 1 - ramp(t, R.page + 0.16, 0.14), background: C.bank, transform: `scale(${1 + gulp * 0.03},${1 - gulp * 0.05})`, transformOrigin: "50% 100%", boxShadow: `inset 0 0 0 5px rgb(25 28 51 / ${(1 - go) * 100}%), 0 30px 50px -30px rgb(25 28 51 / 50%)`, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: "12%", right: "12%", top: 24, height: 16, borderRadius: 99, background: C.ink, opacity: 1 - go }} />
      <div style={{ position: "absolute", left: mix(60, 48, go), right: 60, top: mix(80, 40, go), display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ transform: `scale(${mix(1, 0.6, go)})`, transformOrigin: "0 0" }}>
          <div style={{ fontSize: 78, fontWeight: 850, letterSpacing: "-0.04em", lineHeight: 1.05 }}>{named > 0.5 ? "Monzo Perks" : "Bank account"}</div>
          <div style={{ fontSize: 46, fontWeight: 650, color: "#3f4359", marginTop: 6, opacity: named }}>£9.00 a month</div>
        </div>
        <div style={{ opacity: 1 - clamp(go * 3) }}><Bank size={110} /></div>
      </div>
    </div>
  );
}

function Page() {
  const t = useSec();
  if (t < R.page + 0.06 || t > R.end) return null;
  const k = 880 / 390;
  const tapped = latch(t) >= R.tap;
  const p = ramp(t, R.page + 0.08, 0.1);
  const r = map.payToo;
  return (
    <>
      <div style={{ opacity: p }}>
        <AppWindow src={`perks-${tapped ? 1 : 0}.png`} scroll={300} />
      </div>
      <Finger from={R.tap - 0.6} path={[{ x: 100 + (r.x + r.w / 2) * k, y: 440 + (r.y + r.h / 2 - 300) * k, at: R.tap }]} />
    </>
  );
}

export const SausageRoll = () => {
  const t = useSec();
  const { width } = useVideoConfig();
  const said = (i: number) => R.items[i]! - 0.22;
  return (
    <Frame>
      <div style={{ position: "absolute", width: W, height: H, transform: `scale(${width / W})`, transformOrigin: "0 0" }}>
        {latch(t) < R.end - 1e-4 && (
          <>
            <Things />
            <Page />
            <Card />
            <Lines
              pad
              lines={[
                { at: 0, until: said(1), text: "This came with\na bank account", size: 100 },
                { at: said(1), until: said(2), text: "So did this", size: 100 },
                { at: said(2), until: said(3), text: "And this", size: 100 },
                { at: said(3), until: said(4), text: "And this", size: 100 },
                { at: said(4), until: R.back + 0.15, text: "Even this", size: 100 },
                { at: R.whole - 0.25, until: R.page, text: "Five things.\nOne account.", size: 100, hl: "One account.", hlColor: C.win },
                { at: R.page, until: R.tap, text: "Pay for Uber One too?" },
                { at: R.tap, until: R.end, text: "Then you pay twice", hl: "twice" },
              ]}
            />
          </>
        )}
        <End at={R.end} line={"What's hiding\nin yours?"} bg={C.bank} fine="Monzo Perks is £9.00 a month. Railcard if eligible." />
      </div>
    </Frame>
  );
};
