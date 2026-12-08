# 005 — Tidy tokens and roll with ease-out

- **Status**: DONE
- **Commit**: a81a7a3
- **Severity**: LOW
- **Category**: Cohesion & tokens; easing & duration
- **Estimated scope**: 1 file (src/styles.css), 4 lines

## Problem

```css
/* src/styles.css:18-23 — current */
/* Motion. Strong ease-out for things that arrive; quick ease-in for retreat. */
--draw: 420ms;   /* never read: edges use DRAW_MS = 280 in src/graph/Graph.tsx */
/* src/styles.css:850 — current */
.roll-strip { transition: transform 280ms var(--ease-in-out); }
```

- `--draw` is unused and disagrees with the real 280 ms; it is also over the 300 ms UI budget if anyone picks it up.
- The comment invites `ease-in`, which the project forbids; retreat actually uses `--ease-out`.
- The saving rolls on nearly every tap. `cubic-bezier(0.77, 0, 0.175, 1)` barely moves for the first third of 280 ms, and each retarget restarts from zero speed, so quick taps stall it.

## Target

```css
/* Motion. Strong ease-out for things that arrive and for quick retreats;
   ease-in-out for moves on screen; the drawer curve for the sheet. Never ease-in. */
/* --draw removed */
.roll-strip { transition: transform 280ms var(--ease-out); }
```

## Steps

1. Replace the comment; delete the `--draw` line.
2. Change the `.roll-strip` easing to `var(--ease-out)`.

## Verification

- **Mechanical**: `grep -n "\-\-draw" -r src` finds nothing; `npm run build` passes.
- **Feel check** at 10%: tap three plans quickly; the saving's digits start moving at once and never stop and restart.
- **Done when**: the tokens match what the code uses.
