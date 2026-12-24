# Landing page: the chosen direction

8 December 2026. This combines direction A's structure and writing with
direction C's icons, pastel colours and pills (see `plans/design-directions/`).

`index.html` is a working mock-up. Open it in a browser and tap the plans: the
answer updates from a slice of the real catalogue (10 plans and 5
subscriptions). It isn't wired into the app yet.

- `desktop-first-screen.png`: what loads, with Sky Ultimate TV, Monzo Perks and
  Netflix already selected.
- `desktop-tapped.png`: after also tapping Barclays Blue Rewards, EE All Rounder
  and Apple TV. Two doubles, £17.98 a month, and EE's pick-one choices dashed.
- `desktop.png`, `phone-full.png`: whole pages. `phone.png`: the first phone
  screen, with the summary bar pinned at the bottom.

## What comes from where

| From A | From C |
| --- | --- |
| The question headline and all the copy | Figtree in heavy weights, lilac page |
| The tool on the first screen, answer beside the plans | A pastel colour and line icon for each kind of plan: TV butter, bank mint, phone lilac, subscriptions sky |
| Cheapest mix as a bar comparison | White pills for what's included, with a soft shadow and the price |
| How it works in three steps, then sources | An orange outline for "you pay twice", dashed pills for "you pick one" |
| Plain footer | Round pill buttons and chips; white cards with 24–32px corners |

New: on phones, a dark pill pinned at the bottom says "10 included · £7.99 to
save" until the answer scrolls into view.

## Building it

1. `src/Landing.tsx` renders the tool with the real `reach()`, not the mock's
   own logic. The chips are the same featured plans the checker shows.
2. Remove the background loop and the landing exception in CLAUDE.md. The only
   motion left:
   - chips and buttons scale to 0.97 when pressed (160ms);
   - new pills fade up 4px in 200ms `--ease-out`, 30ms apart;
   - reduced motion: none of it.
   The motion still goes through `/review-animations` before merging.
3. Figtree replaces Unbounded (20 KB against 51 KB).
4. Then carry the same pills, colours and icons into `/check` and `/mix`.
   Done on 24 December 2026: one set of tokens, one typeface and one set of
   groups and icons (`src/lib/groups.ts`, `src/icons.tsx`) for every page.
   New pills now come out of the plan you tapped instead of fading up; see
   `plans/review-unbundle-motion.md`.
