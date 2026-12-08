# 001 — Land delay only for arriving edges

- **Status**: DONE
- **Commit**: a81a7a3
- **Severity**: MEDIUM
- **Category**: Purpose & frequency; interruptibility
- **Estimated scope**: 1 file (src/graph/Graph.tsx), about 20 lines

## Problem

A chip's colour, dot and ×N badge wait for the edge that reaches it to land
("Perk light-up: border and dot change colour as the edge lands, not before").
But the delay is applied whenever the node is reached at all, not only when an
edge is drawing towards it right now:

```tsx
// src/graph/Graph.tsx:65-76 — current
const landDelay = (id: string): number => {
  const node = result.nodes.get(id);
  if (!node) return 0;
  let delay = 0;
  for (const v of node.via) {
    if (v.state === "off" || v.state === "blocked") continue;
    const col = columnOf.get(v.edge.from) ?? 0;
    delay = Math.max(delay, col * COLUMN_STAGGER_MS + DRAW_MS * 0.8);
  }
  return delay;
};
// src/graph/Graph.tsx:103 — current
const delay = reached || n.overlap ? landDelay(id) : 0;
```

The delay feeds `transition-delay: var(--d)` on `.node`, `.node-dot` and
`.badge` (src/styles.css, the `.node` transition list). So:

- Tapping an already-lit perk to say "I also pay directly" holds its pressed
  fill, orange overlap fill and badge for 224 ms (edge from column 0) or
  314 ms (column 1) before the 200 ms fade starts, although no edge draws.
- Deselecting one of two plans that reach a perk leaves the orange fill up
  to 314 ms after the edge has already retracted in 160 ms.

Chip taps happen tens of times a visit; the system's response must snap.

## Target

Only edges that became active in this change delay a node. With no arriving
edge the delay is 0 ms, so the chip answers the tap at once.

## Repo conventions to follow

- Timing constants live at the top of src/graph/Graph.tsx
  (`DRAW_MS = 280`, `COLUMN_STAGGER_MS = 90`); keep them.
- Edge identity is `EdgeResult.index` (src/lib/reach.ts), already used as
  the React key in src/graph/Edges.tsx.
- `src/lib/reach.ts` stays pure: do not change it.

## Steps

1. In `Graph`, keep a ref of the edge indices that were on after the
   previous commit: `const wasOn = useRef<Set<number>>(new Set());`
2. During render compute the set on now:
   `const isOn = (s: string) => s === "active" || s === "option" || s === "trial";`
   and `const onNow = new Set(result.edges.filter((r) => isOn(r.state)).map((r) => r.index));`
3. In `landDelay`, skip any `v` that is not on now **or** was on before:
   `if (!onNow.has(v.index) || wasOn.current.has(v.index)) continue;`
4. Leave line 103 as it is (`reached || n.overlap`): with no arriving edge
   `landDelay` now returns 0.
5. After commit, remember the set: `useLayoutEffect(() => { wasOn.current = onNow; });`
   (no dependency list: it runs after every render, including StrictMode's).

## Boundaries

- Do NOT change durations, easings or the stagger.
- Do NOT touch src/lib/reach.ts, src/graph/Edges.tsx or CSS.
- If the code does not match the excerpts, STOP and report.

## Verification

- **Mechanical**: `npm run typecheck && npm test && npm run test:e2e` all pass.
- **Feel check** (DevTools Animations panel at 10%):
  - Select Sky Ultimate TV: Netflix's fill still waits for its edge to land.
  - Then tap Netflix: its orange fill and ×2 appear with the tap, no pause.
  - Select Monzo Perks and Uber One, then deselect one: the shared perk's
    fill retreats with the edge, not 300 ms later.
  - With `prefers-reduced-motion: reduce`, every change is instant.
- **Done when**: a tap on an already-lit chip shows its new state within one
  frame plus its 200 ms colour fade.
