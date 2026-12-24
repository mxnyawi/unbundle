/**
 * trace: what one item connects to, whatever you have selected. Pointing at a
 * plan shows everything it would bring; pointing at a perk shows every plan
 * that can bring it. What a plan brings comes from reach(), so chains and
 * conditions are the engine's (Monzo's Uber One does not promise Disney+).
 */
import { isLive, reach, type Indexed } from "./reach";

export interface Trace {
  nodes: ReadonlySet<string>;
  /** Indexes into the catalogue's edges. */
  edges: ReadonlySet<number>;
}

export function traceOf(ix: Indexed, id: string, today: string): Trace {
  const nodes = new Set([id]);
  const edges = new Set<number>();
  const add = (index: number) => {
    const edge = ix.catalogue.edges[index]!;
    edges.add(index);
    nodes.add(edge.from).add(edge.to);
  };
  if (ix.plans.has(id)) {
    for (const r of reach(ix, { paid: [id], annual: [] }, today).edges) {
      if (r.state === "active" || r.state === "option" || r.state === "trial") add(r.index);
    }
  }
  for (const i of ix.incoming.get(id) ?? []) if (isLive(ix.catalogue.edges[i]!, today)) add(i);
  return { nodes, edges };
}
