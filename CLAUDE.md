# unbundle: rules for every session

Read README.md for what this is and docs/VERIFICATION.md for the state of the data.

## Data (most important)
- Never edit `data/catalogue.json` without a `sourceUrl` on the provider's own domain that states the perk, plus the exact `quote` and today's `checkedAt`. No invented prices: use `null`.
- Never scrape around a block. If a site refuses automated access, mark the claim unverified and leave it for a person.
- Keep one perk per service; put the tier on the edge; price perks at their cheapest verified tier.
- Run `npm run validate && npm test` after any catalogue change.

## Code
- `src/lib/reach.ts` stays pure and fully unit-tested; the UI never computes reachability itself.
- Load `emil-design-eng` and Anthropic `frontend-design` before UI work when available. Build motion with `animate`; run `review-animations` before committing motion changes. Install with `npx skills add emilkowalski/skills`.
- Motion answers a tap or explains a change. Every animation must become an instant state change under `prefers-reduced-motion`.
- No logos, no brand colours, no stock photos. Sentence case, at most eight words per label, money as pounds with pence.
- Keep the first-screen bundle under 150 KB gzipped.

## Checks
- `npm run typecheck`, `npm test`, `npm run test:e2e` (builds and runs the Worker locally).
