# 003 — Make the sheet interruptible

- **Status**: DONE
- **Commit**: a81a7a3
- **Severity**: MEDIUM
- **Category**: Interruptibility; performance
- **Estimated scope**: 2 files (src/panels/Sheet.tsx, src/styles.css), about 20 lines

## Problem

1. While the sheet closes (280 ms) the backdrop stays mounted at falling
   opacity with `onClick={onClose}` and no `pointer-events: none`, so
   taps on the page in that window are swallowed.
   ```css
   /* src/styles.css .sheet-backdrop — current: no pointer-events rule */
   ```
2. A drag always starts from offset 0, ignoring where the sheet is:
   ```tsx
   // src/panels/Sheet.tsx:113 — current
   drag.current = { id: e.pointerId, y0: e.clientY, dy: 0, samples: [{ dy: 0, t: e.timeStamp }] };
   ```
   Catching the sheet while it opens (420 ms) or springs back jumps it to
   rest under the finger.
3. Every pointer move writes a transform and then reads `sheet.offsetHeight`
   (src/panels/Sheet.tsx:107), forcing a style and layout pass per move.

## Target

- The backdrop only takes pointers while open.
- A grab mid-motion pins the sheet where it is, and the drag continues from
  there (1:1 with the finger).
- The sheet's height is read once per drag.

## Steps

1. src/styles.css, in `.sheet-backdrop` add `pointer-events: none;`, and in
   `.sheet-backdrop[data-open="true"]` add `pointer-events: auto;`.
2. src/panels/Sheet.tsx, `onPointerDown`: return early if `!shown` (no
   grabbing a closing sheet). Read the current offset:
   `const m = new DOMMatrixReadOnly(getComputedStyle(ref.current!).transform); const at = m.m42;`
   Start the drag there: `y0: e.clientY - at, dy: at`, with
   `samples: [{ dy: at, t: e.timeStamp }]`, and store
   `height: ref.current!.offsetHeight` on the drag record (add `height: number` to the `Drag` type).
   If `Math.abs(at) > 0.5`, call `setDragStyle(at)` at once to pin it.
3. In `setDragStyle`, divide by the stored height
   (`drag.current?.height ?? sheet.offsetHeight`) instead of reading
   `sheet.offsetHeight` on each move.
4. In `onPointerUp`, use `d.height` instead of `ref.current?.offsetHeight ?? 600`.

## Boundaries

- Do NOT change durations, easings, `DISMISS_VELOCITY`, `DISMISS_DISTANCE` or `MAX_OVERPULL`.
- Desktop side panel behaviour (mouse) must not change: mouse pointers still return early.

## Verification

- **Mechanical**: `npm run typecheck && npm run test:e2e` (includes the
  mobile test "the sheet springs back from a slow pull and closes on a flick").
- **Feel check** on a phone or mobile emulation, Animations panel at 10%:
  - Open a perk, and grab the sheet mid-rise: it stops under your finger.
  - Pull it down and release slowly, then grab it mid spring-back: no jump.
  - Close it and tap a chip during the fade: the tap lands.
- **Done when**: no grab position makes the sheet jump.
