# Launch videos: the double review

There are three directions, each 1920 × 1080 at 30 fps, H.264 High, yuv420p, 6 Mbps, with a silent AAC track.

| Direction | Length | Idea |
| --- | --- | --- |
| A, price tags | 14.5 s | A grid of six subscriptions with price tags. You tap three plans, and the tags they cover flip to "included". The four doubles gather into one card: £38.92 a month, then £467.04 a year. |
| B, quiz | 13.4 s | Two rounds, "Which come with Sky Ultimate TV?" and "What does Monzo Max include?", then "So what do you pay twice?", which the app answers. |
| C, receipt | 14.0 s | A month's receipt prints. Each plan you tap marks the lines it covers, the total drops to £85.00, and a stamp lands: £38.92 a month, paid twice. |

Every figure comes from `src/facts.ts`. `npm run verify` checks each one against the app's catalogue and engine.

## Review 1: X's guidance (RESEARCH.md, first half)

| Rule | A | B | C |
| --- | --- | --- | --- |
| 16:9, 30 fps, H.264 High, yuv420p, ≥5 Mbps | Pass | Pass | Pass |
| ≤30 s organic, ≤15 s for paid | Pass, 14.5 s | Pass, 13.4 s | Pass, 14.0 s |
| Hook on frame 0, which is the thumbnail | A question over priced tiles | A question with four answers | A challenge beside a printed receipt |
| Product named by 3 s | "Tap your plans on unbundle" at 1.0 s, 44 px | "unbundle quiz" at 0 s, 44 px | "Or tap your plans on unbundle" at 1.2 s, 44 px |
| Problem first, one call to action last | Pass | Pass ("That's twice" at 2.5 s) | Pass |
| No yes/no hook | "What do these cost you?" | "Which come with…" | "Spot the four you pay twice" |
| Clean loop | Last frame is frame 0 (`LoopBack` freezes it) | Same | Same |
| Burned-in text, works muted | Pass | Pass | Pass |
| Every claim provable | `npm run verify` | Same | Same |

## Review 2: the GitHub skills (RESEARCH.md, second half)

This review was done by a separate reviewer that saw the contact sheets, the source and the checklist, but not review 1. These are its findings and what changed:

| Finding | Fix |
| --- | --- |
| A's loop ended on half-merged tiles and the wrong headline | `LoopBack` in parts.tsx crossfades into `<Freeze frame={0}>` of the scene. Used by all three. |
| A's payoff flashed by: "You pay for these twice" got 0.65 s, the year figure 0.4 s | The caption is now "Paid twice" (2 words, 1.1 s). The month figure holds 1.6 s and the year holds 1.8 s. |
| A's big number with a small label was a hero-metric template | The doubles now gather into one card in the tiles' style, so the figure is the merged tiles, not a slide of its own. |
| A named "Xbox Game Pass" at the Ultimate price | Renamed "Game Pass Ultimate" |
| The tag flip spring's damping ratio was 0.68 | Damping raised to 18 (ratio 0.76) |
| The product name was 30 px grey in all three | 44 px ink, by 1.2 s |
| B was trivia, with the product at 10 s, and ran past 15 s | Cut to two rounds. Round one ends on the problem. The app appears at 6.8 s, and it runs 13.4 s. |
| B used full stops in its lines and one transition throughout | Lines rewritten. The finale rises from below instead of wiping from the left. |
| C's receipt was cut off on frame 0 and sat 70 px from the top | The receipt is fully printed on frame 0, 100 px from the top |
| C's stamp landed at 51% and the receipt left before the end | The stamp lands at 54% and the year at 63%. The receipt stays through the end card, so the close echoes the open. |
| The fine print sat 72 px from the bottom | Now 100 px |

Rendering the videos also caught a hooks-order bug: a hook after an early return in `EndCard` and in B's `Final`. Stills render each frame fresh, so only a full render showed it.

The reviewer found C the strongest, because the receipt shows what the product does without any explanation. A came second, and B third.

## Rendering

```
npm ci
REMOTION_BROWSER=/path/to/chrome-headless-shell npm run render   # out/<id>.mp4
npm run stills    # one frame every 0.5 s, plus the last frame, for checking by eye
npm run verify    # every figure against the app
```
