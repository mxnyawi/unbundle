# review-animations: the unbundling, the trace and one design

24 December 2026. Scope: the motion added or changed when the front page's
design was carried into the checker.
- new pills flying out of the tapped plan (`src/hooks/useUnbundle.ts`);
- the hover and focus trace (`src/graph/Graph.tsx`, `.graph[data-tracing]` in `src/styles.css`);
- how the graph's lines draw (`src/graph/Edges.tsx`);
- the counts that now roll (`src/panels/RollingNumber.tsx`);
- the crossfade between pages (`@view-transition` in `src/styles.css`).

Checked frame by frame at 1/20 speed, and timed in headless Chromium at
1440 × 900 with software rendering, so the frame times are a worst case.

## Findings

| Before | After | Why |
| --- | --- | --- |
| `Edges.tsx`: every line drawn through its own mask, each the size of the whole graph (50 masks). Sweeping the pointer over the chips: 95th percentile 117–134ms a frame. Selecting Sky Ultimate TV: median 67ms, 95th percentile 117ms | A solid line draws with its own dash; only dashed lines keep a mask, and it is no bigger than the line (15 masks). Both now 17ms at the median and the 95th percentile | Performance. A mask is repainted on every frame. The mask was a known tradeoff that keeps dashed lines dashed, but solid lines never needed it. |
| `useUnbundle.ts`: on a phone, pills flew from the plan to an answer that is below the screen | Nothing that lands off screen moves; the count in the pinned bar rolls instead | No purpose. Pills passed over the plans on the way to somewhere you can't see. |
| `useUnbundle.ts`: 24ms between pills, up to 6 | 30ms between pills, up to 5, so the last waits 150ms | A stagger is 30–80ms an item. Same longest wait as the last review settled on. |
| `styles.css` `.lp-save`: when the saving first appears, rows sliding down passed over its text | `position: relative; z-index: 1`, so they come out from under it | Physicality. The card is what pushes them. |
| `SavingsPanel.tsx`, `Landing.tsx`: the saving rolled while the count beside it swapped | Both use `Rolling`, 280ms `--ease-out` on `transform` | Cohesion. Listed as a missed opportunity in the first audit (`plans/README.md`). |
| `styles.css`: `@view-transition` inside `@media (prefers-reduced-motion: no-preference)`. On the live site most page changes skipped the fade and logged "ViewTransition opt-in disabled" | The rule is in `index.html`'s head, and `reduce` turns it off | Cohesion. Chrome decides as the page arrives, and a stylesheet can be too late: 8 of 28 runs logged a skipped fade, against none from the head. Found after release; now tested in `tests/e2e/graph.spec.ts`. |

## Verdict

**1. Feel-breaking regressions**
- None left. The flight is 280ms `--ease-out` from the middle of the tapped plan, starting at `scale(0.9)` and no opacity. What was already there settles in 220ms.
- A choice made from the keyboard moves nothing on the front page: the answer is there in the next frame. The trace is instant for keyboard focus too.

**2. Missed simplifications**
- None. Each one answers a tap or a pointer. Pills found through search rise 6px instead of flying, because the sheet they came from has gone.

**3. Performance**
- Row 1. Everything else moves with `transform` and `opacity` only.
- Every position is read before any animation is written, so a tap costs one layout, not one per pill.

**4. Interruptibility and timing**
- A second tap reads where each pill is mid-flight and carries on from there.
- The trace uses transitions. It waits 60ms on the way in, so a pointer passing through changes nothing, and 80ms on the way out, so moving between chips doesn't flash.
- Leaving is faster than arriving: removed pills go at once.

**5. Origin, physicality and cohesion**
- Rows 2 and 4.
- Pages crossfade in 200ms `--ease-out`, and the wordmark moves from one header to the other.

**6. Accessibility**
- Reduced motion: no flight, no settling and no page crossfade. The global rule makes the trace, the lines and the rolling digits instant.
- The trace answers the mouse and keyboard focus, never a touch.

**Decision: Approve**, with the first five rows fixed in the same change and the sixth straight after.

Not judged here: how the flight feels on a real laptop, and real touch
hardware. Both are worth a look with fresh eyes.
