# review-animations: the whole app

8 December 2026, at commit `acfb3d6` (after the landing page rebuild).
Scope:
- every transition and animation in `src/styles.css`;
- the graph's edge drawing and land delay (`src/graph/Edges.tsx`, `src/graph/Graph.tsx`);
- the sheet and its drag (`src/panels/Sheet.tsx`);
- the rolling saving (`src/panels/RollingNumber.tsx`);
- the phone card trees and the new landing page (`src/Landing.tsx`).

## Findings

| Before | After | Why |
| --- | --- | --- |
| `src/Landing.tsx:176,183`: one stagger counter `k` runs across every group of pills, capped at 10, so a pill can wait `--i × 30ms` | Restart the count for each group and cap it at 5 (`--i: min(index in group, 5)`), so the wait is 0–150ms | When a plan's group renders below others, its new pills wait up to 300ms before they start. On a tap you make tens of times, the answer arrives late. A stagger should be 30–80ms per item within one group, not counted from things that didn't change. |
| `src/styles.css:2119`: `.lp-chip` eases `background-color`/`border-color` over 160ms, but the pressed `box-shadow` (2132) appears at once | Add `box-shadow 160ms ease` to the `.lp-chip` transition | The fill eases in while the lift pops, so one tap shows two states that don't match. Colour and shadow changes use `ease`. |
| `src/Landing.tsx:247`: `<strong>{formatPence(result.saving)}</strong>` swaps the number instantly | `<RollingNumber pence={result.saving} />`, which the checker already uses in `SavingsPanel.tsx:19` (280ms `--ease-out`) | The same number rolls in `/check` and jumps on `/`. Rolling shows the change and keeps the two pages consistent. Reduced motion already turns it into an instant change. |

## Verdict

**1. Feel-breaking regressions**
- The landing stagger (row 1). On a typical sequence (Barclays, then EE, then Sky, then Monzo), Monzo's pills started 180–300ms after the tap.

**2. Missed simplifications**
- None. The always-on landing loop, the biggest problem in the last review, is gone.
- What's left all answers a tap:
  - press scale 0.97 at 160ms `--ease-out`;
  - colour changes at 150–200ms `ease`;
  - edges drawing at 280ms;
  - the saving rolling at 280ms;
  - phone tree branches drawing at 220ms with `clip-path`;
  - the sheet at 420ms open and 280ms close (the documented exception).

**3. Performance**
- Clean:
  - no `transition: all`;
  - movement uses only `transform`, `opacity` and `clip-path`;
  - the sheet drag sets `style.transform` directly (`Sheet.tsx:108`), not a parent CSS variable.
- Edge drawing animates `stroke-dashoffset` on SVG masks, which repaints. This was a documented tradeoff in `plans/README.md` (it keeps dashed edges dashed), so it isn't raised again.

**4. Interruptibility and timing**
- Everything that a tap can trigger quickly uses transitions or `@starting-style`, so it can be interrupted. There are no keyframes left in the app.
- The sheet drag has:
  - pointer capture;
  - a dismiss on a fast flick, read from the last 100ms;
  - resistance past its rest position;
  - a grab that starts from where the sheet is.
- The 0.4 px/ms flick threshold and the graph's 90ms column stagger were decided in the last audit (plans 001 and 003), so they aren't raised again.

**5. Origin, physicality and cohesion**
- Rows 2 and 3.
- Nothing starts from `scale(0)`: the badge starts at 0.9, and phone connectors grow with `scaleY` from the top as lines.
- There are no popovers.

**6. Accessibility**
- Reduced motion: a global rule (`styles.css:1385`) brings every animation and transition down to 0.01ms with no delay, and the landing page adds explicit `transition: none` and no press scale.
- Every hover change is gated behind `(hover: hover) and (pointer: fine)` or only changes colour.

**Decision: Block**, until rows 1–3 are fixed.

## Follow-up

All three rows were fixed in the next commit:
- Measured in the browser after tapping Barclays, EE, Sky and then Monzo, every group's new pills start at 0ms and the last one in a group waits 120ms.
- The pressed chip's shadow eases with its fill.
- The landing saving rolls.

While checking the saving box, a wording bug turned up and was fixed in the same commit. When something came with two of your plans and you didn't pay for it directly, the box said you could "stop paying for them twice". It now says it "comes with more than one of your plans", and keeps "cancel the separate one" for things you do pay for directly.

Typecheck, 69 unit tests and the end-to-end tests pass on desktop and phone. Two end-to-end tests were already skipped before these changes.

Re-run `review-animations` on this change before merging.

## Re-review of a2a4670

| Before | After | Why |
| --- | --- | --- |
| `src/Landing.tsx:183`: global counter `k`, capped at 10 (up to 300ms) | `src/Landing.tsx:194`: `--i: min(index in group, 5)`, at most 150ms, measured 0–120ms | Resolved. The first new pill in a group starts as soon as you tap, and the stagger stays at 30ms per item, within 30–80ms. |
| `src/styles.css:2119`: `box-shadow` was not transitioned | `box-shadow 160ms ease` alongside the fill and border | Resolved. Pressing and releasing a chip changes colour and lift together. |
| `src/Landing.tsx:247`: the number swapped instantly | `src/Landing.tsx:260`: `<RollingNumber>`, 280ms `--ease-out` on `transform` | Resolved. The landing page and the checker now animate the saving the same way. Reduced motion makes it instant through the global rule. |

No new findings. Notes that don't block:
- Doubles sort to the front of their group (`src/Landing.tsx:95`). When one appears, the pills reorder instantly and don't replay their entrance. This is an instant state change, which is allowed.
  - Follow-up: the sort is removed. Pills keep the catalogue's order, so a pill that becomes a double changes colour where it is and nothing jumps.
- The pressed-chip shadow is the one property that repaints, on a single element for 160ms.

**Decision: Approve.**
