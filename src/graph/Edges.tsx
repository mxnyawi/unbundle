import { linkHorizontal, linkVertical } from "d3-shape";
import type { ReachResult } from "../lib/reach";
import type { ColumnOf } from "./Graph";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Props {
  result: ReachResult;
  boxes: Map<string, Box>;
  width: number;
  height: number;
  horizontal: boolean;
  columnOf: ColumnOf;
  drawMs: number;
  staggerMs: number;
  /** Edges to pick out while something is pointed at, or null. */
  traced: ReadonlySet<number> | null;
}

const across = linkHorizontal<{ source: [number, number]; target: [number, number] }, [number, number]>();
const down = linkVertical<{ source: [number, number]; target: [number, number] }, [number, number]>();

/** Curve from the right edge of a to the left edge of b, or top-down on phones. */
export function curve(a: Box, b: Box, horizontal: boolean): string {
  const link = horizontal
    ? across({ source: [a.x + a.w, a.y + a.h / 2], target: [b.x, b.y + b.h / 2] })
    : down({ source: [a.x + a.w / 2, a.y + a.h], target: [b.x + b.w / 2, b.y] });
  return link ?? "";
}

/** Room round a curve for its own width, so a mask never clips it. */
const MASK_PAD = 6;
/** Just past the end, so the round cap of an undrawn line leaves no dot at its start. */
const UNDRAWN = 1.03;

/**
 * Two layers. The rest layer always shows every connection in grey. The lit
 * layer sits on top and is drawn along the curve, so edges trace from plan to
 * perk on select and retract quickly on deselect.
 *
 * A solid line draws itself with its own dash. A dashed one has to stay
 * dashed while it draws, so it is revealed by a mask instead. Masks are
 * repainted on every frame, so each is only as big as its own curve.
 */
export function Edges({ result, boxes, width, height, horizontal, columnOf, drawMs, staggerMs, traced }: Props) {
  if (!width || !height) return null;

  const paths = result.edges.flatMap((r) => {
    const node = boxes.get(r.edge.from);
    const b = boxes.get(r.edge.to);
    if (!node || !b) return [];
    const col = columnOf.get(r.edge.from) ?? 0;
    // On phones, curves start below the source's section rather than threading
    // through the chips above them: short curves between stacked sections.
    const section = boxes.get(`§${col}`);
    const a = horizontal || !section ? node : { x: node.x, w: node.w, y: section.y, h: section.h };
    if (!horizontal && b.y <= a.y + a.h) return [];
    const d = curve(a, b, horizontal);
    const on = r.state === "active" || r.state === "option" || r.state === "trial";
    const target = result.nodes.get(r.edge.to);
    const hot = on && r.state !== "trial" && target?.overlap === true;
    const dashed = r.edge.kind !== "included";
    const y1 = horizontal ? a.y + a.h / 2 : a.y + a.h;
    const y2 = horizontal ? b.y + b.h / 2 : b.y;
    const x1 = horizontal ? a.x + a.w : a.x + a.w / 2;
    const x2 = horizontal ? b.x : b.x + b.w / 2;
    const area = {
      x: Math.min(x1, x2) - MASK_PAD,
      y: Math.min(y1, y2) - MASK_PAD,
      width: Math.abs(x2 - x1) + MASK_PAD * 2,
      height: Math.abs(y2 - y1) + MASK_PAD * 2,
    };
    const draw = {
      strokeDashoffset: on ? 0 : UNDRAWN,
      transition: on
        ? `stroke-dashoffset ${drawMs}ms var(--ease-out) ${col * staggerMs}ms`
        : "stroke-dashoffset var(--retract) var(--ease-out) 0ms",
    };
    return [{ key: r.index, d, hot, dashed, area, draw }];
  });

  return (
    <svg className="edges" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <defs>
        {paths
          .filter((p) => p.dashed)
          .map((p) => (
            <mask key={p.key} id={`ub-edge-${p.key}`} maskUnits="userSpaceOnUse" {...p.area}>
              <path d={p.d} className="edge-mask" pathLength={1} style={p.draw} />
            </mask>
          ))}
      </defs>
      <g>
        {paths.map((p) => (
          <path key={p.key} d={p.d} className={`edge-rest${p.dashed ? " dashed" : ""}`} data-traced={traced?.has(p.key)} />
        ))}
      </g>
      <g>
        {paths.map((p) => (
          // The colour and the fade are on the group: the line's own transition is its drawing.
          <g key={p.key} className={`edge-lit${p.hot ? " hot" : ""}${p.dashed ? " dashed" : ""}`} data-traced={traced?.has(p.key)}>
            {p.dashed ? (
              <path d={p.d} mask={`url(#ub-edge-${p.key})`} />
            ) : (
              <path d={p.d} className="edge-draw" pathLength={1} style={p.draw} />
            )}
          </g>
        ))}
      </g>
    </svg>
  );
}
