# Motion review: landing page (/)

`/review-animations` on commit a50d594 (`src/Landing.tsx`, the landing block in
`src/styles.css`). Nothing had to change in the code. Row 1 needs a decision
on the project rules; row 2 is a known cost, kept on purpose.

| Before | After | Why |
| --- | --- | --- |
| Pulse travel 1.2s and pill fade-out about 480ms, looping every 8s (`styles.css` `land-pulse-*`, `land-glow`) vs CLAUDE.md "UI motion under 300ms; only the sheet goes longer" | Keep, and add the landing background to CLAUDE.md as the second documented exception: explanatory, decorative, never blocks a tap, still under reduced motion | STANDARDS allows longer for marketing and explanatory motion. This animation demonstrates how the two tools connect; nothing waits on it. The written rule should say so, so it isn't copied into UI |
| `stroke-dashoffset` keyframes on 7–11 SVG paths (`styles.css:2097–2145`) repaint the SVG layer each frame | Keep: the layer is about 300×300px, pauses off-screen (`Landing.tsx:118`, `data-run`) and is hidden under reduced motion. If a trace ever shows jank, swap to an opacity-only sweep of a lit duplicate path | Not compositor-only, but there's no equivalent GPU-only way to show travel along a curve. The cost is bounded and measured as small |

Checked and left as is:

- Purpose and frequency: explanation, on a page each visitor sees rarely. No keyboard-triggered motion.
- Easing: travel on `--ease-in-out` (moving on screen); pill glow and ×2 badge arrive and leave on `--ease-out`; edge colour on hover uses `ease` (colour change). No `ease-in`.
- Physicality: the ×2 badge enters from `scale(0.9)` with opacity, never `scale(0)`. The pill's lit state is an opacity overlay, so only opacity moves.
- Press: `.land-card:active` `scale(0.98)`, `transform 160ms var(--ease-out)`. Arrow nudge `translateX(3px)` 200ms `--ease-out`, hover-gated.
- Hover gating: card border, arrow nudge and edge brightening sit in `@media (hover: hover) and (pointer: fine)`. Keyboard focus shows the same lit edges with `transition: none`.
- Interruptibility: the loops are ambient and never triggered by input. Hover and press use transitions.
- Sync: pulses and pills share one delay per perk (`Landing.tsx:76`), set once per layout. `--delay` on the pill drives only its own badge, and only when the layout changes, so there are no style-recalc storms.
- Reduced motion (`styles.css:2218`): no pulses, no glow loop, Netflix shown ×2 at rest, every transition instant. The global rule at `styles.css:1385` covers anything else.

Feel-check before calling it final: play the loop at 3× duration in the
DevTools Animations panel. The strong in-out curve keeps the comet hidden
for its first ~300ms, which reads as a beat at the card edge and at the pill.
Confirm that beat feels deliberate, not late.

Verdict: **Approve**. Row 1 is now written into CLAUDE.md (Code, motion rule).
