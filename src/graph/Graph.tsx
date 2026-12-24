import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { NodeResult, ReachResult } from "../lib/reach";
import { ix } from "../lib/catalogue";
import { GROUPS, groupOf } from "../lib/groups";
import { formatPence } from "../lib/money";
import { traceOf } from "../lib/trace";
import { GroupIcon, Tick } from "../icons";
import type { Columns } from "./layout";
import { Edges, type Box } from "./Edges";
import { DESKTOP, useMediaQuery } from "../hooks/useMediaQuery";

interface Props {
  columns: Columns;
  result: ReachResult;
  today: string;
  onToggle: (id: string) => void;
  onDetails: (id: string) => void;
  onSearch: () => void;
}

/** Column index of each node, used to stagger motion left to right. */
export type ColumnOf = Map<string, 0 | 1 | 2>;

const DRAW_MS = 280;
const isOn = (s: string) => s === "active" || s === "option" || s === "trial";
const COLUMN_STAGGER_MS = 90;
/** Long enough to cross the gap between two chips without the graph flashing back. */
const TRACE_LINGER_MS = 80;

export function Graph({ columns, result, today, onToggle, onDetails, onSearch }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const [boxes, setBoxes] = useState<Map<string, Box>>(new Map());
  const [size, setSize] = useState({ w: 0, h: 0 });
  const horizontal = useMediaQuery(DESKTOP);

  const columnOf: ColumnOf = new Map();
  columns.pay.forEach((id) => columnOf.set(id, 0));
  columns.members.forEach((id) => columnOf.set(id, 1));
  columns.perks.forEach((id) => columnOf.set(id, 2));

  const measure = useCallback(() => {
    const root = container.current;
    if (!root) return;
    const origin = root.getBoundingClientRect();
    const next = new Map<string, Box>();
    for (const [id, el] of nodes.current) {
      const r = el.getBoundingClientRect();
      next.set(id, { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height });
    }
    setBoxes(next);
    setSize({ w: origin.width, h: origin.height });
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [measure, columns, horizontal]);

  useLayoutEffect(() => {
    const root = container.current;
    if (!root) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(root);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [measure]);

  // Point at a chip, or Tab to it, and everything it connects to stands out
  // from the rest (src/lib/trace.ts). It is a look, not a choice: a tap ends
  // it, so the whole answer shows.
  const [at, setAt] = useState<{ id: string; keyboard: boolean } | null>(null);
  const linger = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(linger.current), []);
  const trace = useMemo(() => (at ? traceOf(ix, at.id, today) : null), [at, today]);
  const pointAt = (id: string, keyboard: boolean) => {
    clearTimeout(linger.current);
    setAt({ id, keyboard });
  };
  const pointAway = (now: boolean) => {
    clearTimeout(linger.current);
    if (now) setAt(null);
    else linger.current = setTimeout(() => setAt(null), TRACE_LINGER_MS);
  };

  const register = (id: string) => (el: HTMLElement | null) => {
    if (el) nodes.current.set(id, el);
    else nodes.current.delete(id);
  };

  // Edges on now, and those on after the last commit: only an edge that is
  // arriving in this change makes a node wait. A tap on an already-lit chip,
  // or a deselect, answers at once.
  const onNow = new Set(result.edges.filter((r) => isOn(r.state)).map((r) => r.index));
  const wasOn = useRef<Set<number>>(new Set());
  useLayoutEffect(() => {
    wasOn.current = onNow;
  });

  /** When a node lights, wait for the edge that reaches it to land first. */
  const landDelay = (id: string): number => {
    const node = result.nodes.get(id);
    if (!node) return 0;
    let delay = 0;
    for (const v of node.via) {
      if (!onNow.has(v.index) || wasOn.current.has(v.index)) continue;
      const col = columnOf.get(v.edge.from) ?? 0;
      delay = Math.max(delay, col * COLUMN_STAGGER_MS + DRAW_MS * 0.8);
    }
    return delay;
  };

  // Say "included" only for what is really held; a pick or a trial says so.
  const included = (n: NodeResult): string | false =>
    n.via.some((v) => v.state === "active")
      ? "included"
      : n.via.some((v) => v.state === "option")
        ? "one you could pick"
        : n.via.some((v) => v.state === "trial")
          ? "trial or offer, not counted"
          : false;

  const renderNode = (id: string, kind: "plan" | "member" | "perk") => {
    const n = result.nodes.get(id);
    if (!n) return null;
    const plan = ix.plans.get(id);
    const reached = n.via.some((v) => v.state !== "off" && v.state !== "blocked");
    const meta =
      kind === "plan"
        ? n.paid && n.monthlyPrice != null
          ? formatPence(n.monthlyPrice)
          : plan?.priceMonthly != null
            ? formatPence(plan.priceMonthly)
          : plan?.priceAnnual != null
            ? `${formatPence(plan.priceAnnual)}/yr`
            : ""
        : n.paid && n.monthlyPrice != null
          ? formatPence(n.monthlyPrice)
          : "";
    // The accessible name is the visible text, then the state in words, so
    // what a voice-control user reads on the chip is what they can say.
    const status =
      kind === "plan"
        ? [n.paid && "you pay for this"]
        : [included(n), n.overlap && "paid more than once", n.paid && (included(n) ? "you also pay directly" : "you pay for this")];
    const said = status.filter(Boolean).join(", ");
    const visible = [n.name, n.overlap && `×${n.count}`, meta].filter(Boolean).join(" ");
    const delay = reached || n.overlap ? landDelay(id) : 0;
    return (
      <li
        key={id}
        className="node-wrap"
        ref={register(id)}
        data-traced={trace?.nodes.has(id)}
        onPointerEnter={(e) => e.pointerType === "mouse" && pointAt(id, false)}
        onPointerLeave={(e) => e.pointerType === "mouse" && pointAway(false)}
        onFocus={(e) => e.target.matches(":focus-visible") && pointAt(id, true)}
        onBlur={() => at?.keyboard && pointAway(true)}
      >
        <button
          type="button"
          className={`node node-${kind}`}
          aria-pressed={n.paid}
          aria-label={said ? `${visible}, ${said}` : visible}
          data-lit={kind !== "plan" && reached}
          data-overlap={n.overlap}
          data-group={kind === "plan" ? groupOf(ix, id) : undefined}
          style={{ ["--d" as string]: `${delay}ms` }}
          onClick={() => {
            pointAway(true);
            onToggle(id);
          }}
        >
          {kind === "plan" ? <Tick /> : <span className="node-dot" aria-hidden="true" />}
          <span className="node-name">{n.name}</span>
          {n.overlap && (
            <span className="badge" aria-hidden="true">
              ×{n.count}
            </span>
          )}
          {meta && (
            <span className="node-meta tabular" aria-hidden="true">
              {meta}
            </span>
          )}
        </button>
        <button type="button" className="node-more" aria-label={`Details for ${n.name}`} onClick={() => onDetails(id)}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </li>
    );
  };

  return (
    <div className="graph" ref={container} data-tracing={trace !== null} data-keyboard={at?.keyboard}>
      <Edges
        result={result}
        boxes={boxes}
        width={size.w}
        height={size.h}
        horizontal={horizontal}
        columnOf={columnOf}
        drawMs={DRAW_MS}
        staggerMs={COLUMN_STAGGER_MS}
        traced={trace?.edges ?? null}
      />
      <section className="col col-pay" aria-labelledby="col-pay" ref={register("§0")}>
        <h2 className="col-title" id="col-pay">
          You pay
        </h2>
        {GROUPS.map((g) => {
          const ids = columns.pay.filter((id) => groupOf(ix, id) === g.id);
          if (ids.length === 0) return null;
          return (
            <div key={g.id} className="pay-group">
              <h3 className="pay-title">
                <GroupIcon group={g.id} small />
                {g.label}
              </h3>
              <ul className="col-list">{ids.map((id) => renderNode(id, "plan"))}</ul>
            </div>
          );
        })}
        <button type="button" className="add-plan" onClick={onSearch}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          </svg>
          Add another plan
        </button>
      </section>
      {columns.members.length > 0 && (
        <section className="col col-members" aria-labelledby="col-members" ref={register("§1")}>
          <h2 className="col-title" id="col-members">
            Memberships
          </h2>
          <ul className="col-list">{columns.members.map((id) => renderNode(id, "member"))}</ul>
        </section>
      )}
      <section className="col col-perks" aria-labelledby="col-perks" ref={register("§2")}>
        <h2 className="col-title" id="col-perks">
          Perks
        </h2>
        <ul className="col-list">{columns.perks.map((id) => renderNode(id, "perk"))}</ul>
      </section>
    </div>
  );
}
