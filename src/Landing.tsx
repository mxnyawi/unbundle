import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { catalogue, ix } from "./lib/catalogue";
import { nameOf } from "./lib/reach";
import { decodeSelection } from "./lib/state";
import { trackLcp, trackVisit } from "./metrics";
import { Footer } from "./Footer";

/**
 * The perks that sit between the two tools. Both tools speak in perks: the
 * checker finds them inside your plans, the mix finds plans that cover them.
 * The background shows that: pulses leave the first card, light a perk, and
 * carry on into the second. Netflix arrives twice and turns orange, the
 * app's colour for something paid for more than once.
 */
const PERKS: readonly { id: string; optional?: boolean }[] = [
  { id: "netflix" },
  { id: "disney-plus" },
  { id: "uber-one" },
  { id: "railcard", optional: true },
  { id: "apple-music", optional: true },
];
const TWICE = "netflix";
/** Seconds for one perk's full loop. One perk starts every CYCLE / n seconds. */
const CYCLE = 8;

type Pt = { x: number; y: number };
type Edge = { key: string; d: string; side: "in" | "out"; twice: boolean; delay: number };
type Field = { w: number; h: number; edges: Edge[]; delays: Record<string, number> };

function curve(a: Pt, b: Pt, vertical: boolean): string {
  const r = (n: number) => Math.round(n * 10) / 10;
  if (vertical) {
    const m = (a.y + b.y) / 2;
    return `M${r(a.x)} ${r(a.y)}C${r(a.x)} ${r(m)} ${r(b.x)} ${r(m)} ${r(b.x)} ${r(b.y)}`;
  }
  const m = (a.x + b.x) / 2;
  return `M${r(a.x)} ${r(a.y)}C${r(m)} ${r(a.y)} ${r(m)} ${r(b.y)} ${r(b.x)} ${r(b.y)}`;
}

/**
 * Measures the two cards and the visible perk pills, and returns the curves
 * between them. Side by side on wide screens, stacked on phones.
 */
function useField(
  stage: RefObject<HTMLElement | null>,
  from: RefObject<HTMLElement | null>,
  to: RefObject<HTMLElement | null>,
  pills: RefObject<Map<string, HTMLElement>>,
): Field | null {
  const [field, setField] = useState<Field | null>(null);

  useLayoutEffect(() => {
    const measure = () => {
      const s = stage.current;
      const a = from.current;
      const b = to.current;
      if (!s || !a || !b) return;
      const o = s.getBoundingClientRect();
      const rel = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        return { left: r.left - o.left, top: r.top - o.top, right: r.right - o.left, bottom: r.bottom - o.top, width: r.width, height: r.height };
      };
      const ra = rel(a);
      const rb = rel(b);
      const vertical = rb.top >= ra.bottom - 1;
      const shown = PERKS.filter((p) => {
        const el = pills.current.get(p.id);
        return el && el.offsetParent !== null;
      });
      const n = shown.length;
      const edges: Edge[] = [];
      const delays: Record<string, number> = {};
      shown.forEach((p, k) => {
        const rp = rel(pills.current.get(p.id)!);
        const t = n === 1 ? 0.5 : k / (n - 1);
        const delay = Math.round((k * CYCLE * 100) / n) / 100;
        const twice = p.id === TWICE;
        delays[p.id] = delay;
        let starts: Pt[];
        let pin: Pt;
        let pout: Pt;
        let end: Pt;
        if (vertical) {
          const ax = ra.left + ra.width * (0.2 + 0.6 * t);
          starts = twice ? [{ x: ax - 22, y: ra.bottom }, { x: ax + 22, y: ra.bottom }] : [{ x: ax, y: ra.bottom }];
          pin = { x: rp.left + rp.width / 2, y: rp.top };
          pout = { x: pin.x, y: rp.bottom };
          end = { x: rb.left + rb.width * (0.2 + 0.6 * t), y: rb.top };
        } else {
          const ay = ra.top + ra.height * (0.22 + 0.56 * t);
          starts = twice ? [{ x: ra.right, y: ay - 26 }, { x: ra.right, y: ay + 26 }] : [{ x: ra.right, y: ay }];
          pin = { x: rp.left, y: rp.top + rp.height / 2 };
          pout = { x: rp.right, y: pin.y };
          end = { x: rb.left, y: rb.top + rb.height * (0.22 + 0.56 * t) };
        }
        starts.forEach((st, j) => edges.push({ key: `${p.id}-in-${j}`, d: curve(st, pin, vertical), side: "in", twice, delay }));
        edges.push({ key: `${p.id}-out`, d: curve(pout, end, vertical), side: "out", twice: false, delay });
      });
      setField({ w: o.width, h: o.height, edges, delays });
    };

    measure();
    const ro = new ResizeObserver(measure);
    for (const el of [stage.current, from.current, to.current, ...pills.current.values()]) if (el) ro.observe(el);
    // Web fonts change the pills' widths after the first measure.
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => ro.disconnect();
  }, [stage, from, to, pills]);

  return field;
}

/** The background only runs while someone can see it. */
function useOnScreen(ref: RefObject<HTMLElement | null>): boolean {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setOn(entry?.isIntersecting ?? true));
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return on;
}

function savedCounts(): { plans: number; wishes: number } {
  let plans = 0;
  let wishes = 0;
  try {
    const sel = decodeSelection(localStorage.getItem("unbundle:v1") ?? "");
    plans = sel?.paid.length ?? 0;
    const wish = JSON.parse(localStorage.getItem("unbundle:wish:v1") ?? "null") as { wishes?: unknown } | null;
    wishes = Array.isArray(wish?.wishes) ? wish.wishes.length : 0;
  } catch {
    // Storage blocked: everyone is new.
  }
  return { plans, wishes };
}

const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function Landing() {
  const stage = useRef<HTMLDivElement>(null);
  const check = useRef<HTMLAnchorElement>(null);
  const mix = useRef<HTMLAnchorElement>(null);
  const pills = useRef(new Map<string, HTMLElement>());
  const field = useField(stage, check, mix, pills);
  const running = useOnScreen(stage);
  const [saved] = useState(savedCounts);

  useEffect(() => {
    trackVisit();
    trackLcp();
  }, []);

  return (
    <>
      <main className="land">
        <div className="land-stage" ref={stage} data-ready={field !== null} data-run={running}>
          {field && (
            <svg
              className="land-field"
              width={field.w}
              height={field.h}
              viewBox={`0 0 ${field.w} ${field.h}`}
              aria-hidden="true"
              focusable="false"
            >
              {field.edges.map((e) => (
                <path key={e.key} className="land-edge" data-side={e.side} d={e.d} />
              ))}
              {field.edges.map((e) => (
                <path
                  key={`${e.key}-pulse`}
                  className="land-pulse"
                  data-side={e.side}
                  data-twice={e.twice}
                  d={e.d}
                  pathLength={100}
                  style={{ animationDelay: `${e.delay}s` }}
                />
              ))}
            </svg>
          )}

          <a className="land-card" href="/check" ref={check} data-feature="check">
            <p className="land-eyebrow">Already paying for plans</p>
            <h2 className="land-title">See what you get free</h2>
            <p className="land-body">
              Tap your bank, phone and TV plans. See every subscription they include, and what you pay for twice.
            </p>
            <span className="land-cta">
              {saved.plans > 0 ? `Back to your ${saved.plans} ${saved.plans === 1 ? "plan" : "plans"}` : "Check my plans"}
              <Arrow />
            </span>
          </a>

          <div className="land-pills" aria-hidden="true">
            {PERKS.map((p) => (
              <span
                key={p.id}
                className="land-pill"
                data-optional={p.optional === true}
                data-twice={p.id === TWICE}
                ref={(el) => {
                  if (el) pills.current.set(p.id, el);
                  else pills.current.delete(p.id);
                }}
                style={{ "--delay": `${field?.delays[p.id] ?? 0}s` } as CSSProperties}
              >
                {nameOf(ix, p.id)}
                {p.id === TWICE && <span className="land-x2">×2</span>}
              </span>
            ))}
          </div>

          <a className="land-card" href="/mix" ref={mix} data-feature="mix">
            <p className="land-eyebrow">Starting from scratch</p>
            <h2 className="land-title">Find the cheapest mix</h2>
            <p className="land-body">
              List the subscriptions you want. We find the cheapest set of plans that covers all of them.
            </p>
            <span className="land-cta">
              {saved.wishes > 0 ? "Back to your mix" : "Build my mix"}
              <Arrow />
            </span>
          </a>
        </div>

        <ul className="land-facts" aria-label="About the data">
          <li>
            <strong>{catalogue.providers.length}</strong> UK providers
          </li>
          <li>
            <strong>{catalogue.edges.length}</strong> perk links, each with a source
          </li>
          <li>
            Checked <strong>{longDate(catalogue.updatedAt)}</strong>
          </li>
          <li>No sign-up, no bank linking</li>
        </ul>
      </main>
      <Footer />
    </>
  );
}

function Arrow() {
  return (
    <svg className="land-arrow" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8h9M8.5 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
