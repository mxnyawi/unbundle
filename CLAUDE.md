# unbundle: rules for every session

Read README.md for what this is and docs/VERIFICATION.md for the state of the data.

## Data (most important)
- Never edit `data/catalogue.json` without a `sourceUrl` on the provider's own domain that states the perk, plus the exact `quote` and today's `checkedAt`. No invented prices: use `null`.
- Never scrape around a block. If a site refuses automated access, mark the claim unverified and leave it for a person.
- Keep one perk per service; put the tier on the edge; price perks at their cheapest verified tier.
- Run `npm run validate && npm test` after any catalogue change.
- The refresh job (`worker/refresh/`) follows the same rules. A model's answer
  is used only if its quote is on the page word for word. Keep those checks in
  `accept()` and their tests in `tests/unit/refresh.test.ts`. Plain `included`
  edges are the only ones it may add on its own.

## Code
- `src/lib/reach.ts` stays pure and fully unit-tested; the UI never computes reachability itself.
- Before UI work, load `emil-design-eng` (vendored in `.claude/skills`) and Anthropic `frontend-design` if available. Build motion with `animate` and drags with `gestures`. Run `review-animations` on every motion change before committing, and keep its findings table in the PR.
- Motion answers a tap or explains a change. Every animation must become an instant state change under `prefers-reduced-motion`. This is stricter than Emil's "gentler, not zero", on purpose: the PRD asks for it.
- Use the motion tokens in `src/styles.css` (`--ease-out`, `--ease-in-out`, `--ease-drawer`). Never use `ease-in`. Keep UI motion under 300ms. Two exceptions only: the sheet, and the landing
  page background (`src/Landing.tsx`), which explains how the tools connect, never
  blocks a tap, pauses off-screen and stands still under reduced motion.
- No logos, no brand colours, no stock photos. Sentence case, at most eight words per label, money as pounds with pence.
- Keep the first-screen bundle under 150 KB gzipped.

## Checks
- `npm run typecheck`, `npm test`, `npm run test:e2e` (builds and runs the Worker locally).
