# Motion plans

Written by `improve-animations` (standard effort, three read-only auditors)
at commit `a81a7a3`, as the PRD's pre-launch motion audit.

## Vetted findings

| # | Severity | Category | Location | Finding | Fix summary |
| --- | --- | --- | --- | --- | --- |
| 1 | MEDIUM | Purpose & frequency, interruptibility | src/graph/Graph.tsx:103 | Chips wait for the edge-landing delay (224 to 314 ms) even when no edge is drawing: paying for an already-lit perk, or deselecting one of two sources, lags behind the tap | Delay only for edges that became active in this change ([001](001-land-delay-only-for-arriving-edges.md)) |
| 2 | MEDIUM | Purpose & frequency | src/styles.css:163 | The empty-state dot pulses forever (2.4 s loop): decoration, against "motion never decorates" | Delete the pulse ([002](002-remove-idle-pulse.md)) |
| 3 | MEDIUM | Interruptibility | src/styles.css (.sheet-backdrop), src/panels/Sheet.tsx:113 | The closing backdrop swallows taps for 280 ms; grabbing a moving sheet jumps it to rest; every drag move forces a layout read | Backdrop ignores pointers while closed; a drag starts from the sheet's current offset; height read once per drag ([003](003-sheet-interruptible.md)) |
| 4 | MEDIUM | Physicality & origin | src/styles.css (.node-more, .add-plan, .result) | Three pressables give no press feedback; the details chevron sits beside the most-tapped chips | `scale(0.97)` on `:active`, 160 ms `--ease-out` ([004](004-press-feedback.md)) |
| 5 | LOW | Cohesion & tokens, easing | src/styles.css:18-23, :850 | Unused `--draw: 420ms` disagrees with `DRAW_MS = 280`; the token comment says "ease-in for retreat" (nothing uses ease-in); the saving roll starts slow on every tap and stalls when retargeted | Drop the token, fix the comment, roll with `--ease-out` ([005](005-tokens-and-roll.md)) |

Rejected after re-reading the code: the badge replaying when a count
returns to 2 (that is the signature moment firing again, by design); the
0.4 px/ms flick threshold (documented as matching Vaul); drawing edges
through masks (a documented tradeoff that keeps dashed edges dashed);
`ease` on colour changes (AUDIT.md prescribes `ease` for colour).

## Missed opportunities (additive, not planned yet)

1. The doubles list in the savings panel and its sheet swaps instantly when an overlap appears; everything below it jumps (src/panels/SavingsPanel.tsx:50-64).
2. Opening a different item from inside an open sheet swaps the content and snaps the sheet's height (src/App.tsx:238, :254).
3. Picking from search re-lays out the graph with no cue where the new chip landed (src/graph/layout.ts:60).
4. The included-perks count swaps while the saving above it rolls (src/panels/SavingsPanel.tsx:24).

## Plans

| Plan | Title | Severity | Status |
| --- | --- | --- | --- |
| 001 | Land delay only for arriving edges | MEDIUM | DONE |
| 002 | Remove the idle pulse | MEDIUM | DONE |
| 003 | Make the sheet interruptible | MEDIUM | DONE |
| 004 | Press feedback on three buttons | MEDIUM | DONE |
| 005 | Tidy tokens and roll with ease-out | LOW | DONE |

All five were carried out in the working tree after this audit, together
with the phone layout overhaul (src/phone/), which replaces the drawn graph
on narrow screens and so retires the phone half of the edge-draw motion.

Order: 001 first (highest leverage, most frequent action), then 002 to 005 in
any order. They touch separate rules; 002 and 005 both edit src/styles.css.
