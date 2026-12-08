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

/**
 * Two layers. The rest layer always shows every connection in grey. The lit
 * layer sits on top, revealed by a mask whose stroke is drawn along the curve,
 * so edges trace from plan to perk on select and retract quickly on deselect.
 * Drawing through a mask keeps dashed edges dashed while they draw.
 */
export function Edges({ result, boxes, width, height, horizontal, columnOf, drawMs, staggerMs }: Props) {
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
    return [{ key: r.index, d, on, hot, dashed, delay: col * staggerMs }];
  });

  return (
    <svg className="edges" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <defs>
        {paths.map((p) => (
          <mask key={p.key} id={`ub-edge-${p.key}`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}>
            <path
              d={p.d}
              className="edge-mask"
              pathLength={1}
              style={{
                strokeDashoffset: p.on ? 0 : 1,
                transition: p.on
                  ? `stroke-dashoffset ${drawMs}ms var(--ease-out) ${p.delay}ms`
                  : "stroke-dashoffset var(--retract) var(--ease-out) 0ms",
              }}
            />
          </mask>
        ))}
      </defs>
      <g>
        {paths.map((p) => (
          <path key={p.key} d={p.d} className={`edge-rest${p.dashed ? " dashed" : ""}`} />
        ))}
      </g>
      <g>
        {paths.map((p) => (
          <path
            key={p.key}
            d={p.d}
            mask={`url(#ub-edge-${p.key})`}
            className={`edge-lit${p.hot ? " hot" : ""}${p.dashed ? " dashed" : ""}`}
          />
        ))}
      </g>
    </svg>
  );
}
