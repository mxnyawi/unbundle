# review-animations: the plan pages

24 December 2026. Scope: the motion on `/plans` and `/plans/<id>`
(`src/pages/`, `.pp-*` in `src/styles.css`). Nothing moves on load: these
pages are read, often straight from a search result. A tap on "I pay too"
turns its line and row orange and rolls the figure.

## Findings

| Before | After | Why |
| --- | --- | --- |
| `.pay-toggle` in a row grew by the width of its tick when pressed, so the price beside it jumped left | `min-width: 116px`, as wide ticked as not | Nothing under the finger should move for a colour change. |
| `PlanPage.tsx`: each kind of answer had its own number, so going from "worth" to "paid twice" swapped it | One `RollingNumber` throughout, so it rolls on from what it last said (280ms `--ease-out`, `transform`) | Explains the change: the same figure, now counting something else. |
| `.pp-number` turned orange at once while its digits rolled | `transition: color 160ms ease`, with the line and the row | Cohesion. One tap, one change. |
| The caption's length changed the plan's height, and "How to cancel" could add a line to every row | `.pp-figure` keeps room for the longest caption; a row holds both of its texts in one place, one unseen | Spatial consistency. Every perk of all 51 plans ticked at 320, 375 and 1280px: nothing moves. |

## Verdict

**1. Feel-breaking regressions**: none.

**2. Missed simplifications**: none. No entrance, no scroll reveal, no
stagger: there is no change to explain when a page opens.

**3. Performance**: `stroke`, `background-color`, `border-color` and `color`
repaint one row and one line. The only movement is the digits, on `transform`.
The lines are drawn from row numbers, so nothing is measured.

**4. Interruptibility and timing**: all transitions, 150 to 160ms. A second
tap turns back from wherever the first had got to.

**5. Origin, physicality and cohesion**: links press to `scale(0.97)` in
160ms `--ease-out`, as elsewhere. Pages crossfade as the rest of the site does.

**6. Accessibility**: the global reduced-motion rule makes all of it instant.
Hover changes are behind `(hover: hover) and (pointer: fine)`.

**Decision: Approve**, with all four rows fixed in the same change.
