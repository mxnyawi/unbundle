# unbundle: rules for every session

Read README.md for what this is and docs/VERIFICATION.md for the state of the data.

## Data (most important)
- Never edit `data/catalogue.json` without a `sourceUrl` on the provider's own domain that states the perk, plus the exact `quote` and today's `checkedAt`. No invented prices: use `null`.
- Never scrape around a block. If a site refuses automated access, mark the claim unverified and leave it for a person.
- Keep one perk per service; put the tier on the edge; price perks at their cheapest verified tier.
- Run `npm run validate && npm test` after any catalogue change.
- The refresh job (`worker/refresh/`) follows the same rules, and runs with
  nobody watching. Nothing it does rests on one model's word:
  - A proposal is used only if its quote is on the page word for word. Keep
    those checks in `accept()`, with tests in `tests/unit/refresh.test.ts`.
  - A second model (`worker/refresh/verify.ts`) must agree, and must read the
    same price without being told the first model's. No reviewer answer
    means no change. Never apply a change that skipped `settle()`.
  - With both, it may reword, reprice, and add inclusions, choices, trials,
    new-customer offers, new perks and new plans of a provider we list.
    New providers and new source pages are for a person.
- `/api/health` `attention` is the only list a person must act on. Add to it
  (`worker/refresh/health.ts`) only what a person can actually fix.

## Code
- `src/lib/reach.ts` stays pure and fully unit-tested; the UI never computes reachability itself.
- Before UI work, load `emil-design-eng` (vendored in `.claude/skills`) and Anthropic `frontend-design` if available. Build motion with `animate` and drags with `gestures`. Run `review-animations` on every motion change before committing, and keep its findings table in the PR.
- Motion answers a tap or explains a change. Every animation must become an instant state change under `prefers-reduced-motion`. This is stricter than Emil's "gentler, not zero", on purpose: the PRD asks for it.
- Use the motion tokens in `src/styles.css` (`--ease-out`, `--ease-in-out`, `--ease-drawer`). Never use `ease-in`. Keep UI motion under 300ms. One exception only: the sheet.
- No logos, no brand colours, no stock photos. Sentence case, at most eight words per label, money as pounds with pence.
- Keep the first-screen bundle under 150 KB gzipped.

## Marketing videos
- Before making one, read the private Buffer post template "Video review" and the
  video playbook (`marketing/shorts/PLAYBOOK.md` in the OpenVotes repo). This repo
  is public: never put their figures here.

## Checks
- `npm run typecheck`, `npm test`, `npm run test:e2e` (builds and runs the Worker locally).
