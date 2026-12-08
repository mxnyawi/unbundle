# Motion review: phone overhaul and plans 001–005

`/review-animations` on the uncommitted diff (styles.css, Graph.tsx, Sheet.tsx,
phone/PhoneView.tsx). Rows 1–3 were fixed before commit.

| Before | After | Why |
| --- | --- | --- |
| `Tree` gave a row after a branch with children the same `--i` as that branch's first child (`src/phone/PhoneView.tsx`) | `rowsIn(item)` advances the index past every nested row | Stagger should follow reading order; siblings and children were drawing at once |
| `.m-card-head:active { transform: scale(0.97) }` | `opacity: 0.6`, `transition: opacity 160ms var(--ease-out)` | Scaling a full-width header alone pulls it away from its card border (a 10px shrink at 0.97) |
| Tree row buttons (`button.m-row-text`) had no press state | Same 0.6 dim on `:active` | Every pressable needs feedback; matches the card header |

Checked and left as is:

- Card entry: `@starting-style` opacity + 6px rise, 200ms `--ease-out`; exits instant.
- Connectors: `clip-path` inset reveal 220ms, rail `scaleY` 220ms, 30ms stagger capped at 6. Decorative, never blocks a tap.
- Reduced motion: the global rule zeroes durations and delays, so `@starting-style` entries are instant.
- Chips, pay toggle, `.node-more`, `.add-plan`, `.result`: 160ms `--ease-out` press, 0.97–0.98.
- Graph `landDelay` now waits only for edges arriving in this change.
- Sheet: caught mid-motion from its computed offset; a closing sheet is not caught; the closing backdrop takes no taps.
- `.roll-strip` on `--ease-out`: it answers a tap, so it should start fast.

Feel-check on a real phone: the card rise at 2–5× slow motion; and iOS Safari,
which has no scroll anchoring, when "I pay too" adds a "Paid twice" card above
the row under your finger.

Verdict: approve after rows 1–3, which are done.
