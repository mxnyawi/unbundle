# unbundle

**See which UK subscriptions you already get free through the plans you pay
for, and where you pay twice.**

Tap the plans you pay for: bank accounts, phone plans, TV packages,
memberships. Lines light up to every perk they include, chains included
(bank → Uber One → Disney+). Anything you get more than once turns orange, and
one number shows the monthly money you could stop paying.

- No sign-up, no bank linking. Your selections stay in your browser and in a
  share link you choose to send.
- Every perk links to the page that proves it, with the exact quote and a
  "checked N days ago" date.
- A daily job re-reads every source page and flags any whose wording has
  changed.
- Open source (MIT); the catalogue is open data (CC BY 4.0).

> **Status:** v1. 20 providers, 45 plans, 32 perks, 124 inclusions, all
> verified against providers' own pages on 8 December 2026. See
> [docs/VERIFICATION.md](docs/VERIFICATION.md) for what was checked and what
> is still open, and [docs/DEMAND.md](docs/DEMAND.md) for the demand research.

## How it works

```
data/catalogue.json  ──►  src/lib/reach.ts  ──►  React graph (SVG edges + buttons)
   plans, perks,          pure function:          savings panel, perk sheet,
   edges with proof       selections → lit,       search, share
                          counts, saving
```

The catalogue is a directed graph. **Plans** are what you pay for. **Perks**
are what you receive. A plan can also be a perk target: Uber One is paid for
directly, but also arrives free through Monzo Perks. Each **edge** has a kind:

| Kind | Meaning | Counts towards the saving? |
|---|---|---|
| `included` | Always on while the parent plan is active | Yes |
| `pickOne` | One of a named group (EE Inclusive Extras, O2 Ultimate Extra) | Yes, but only one per group (the most valuable) |
| `conditional` | On only when a condition holds: `paidDirect`, `annualBilling`, `age18to24`, `newCustomer` | Yes, except `newCustomer` |
| `trial` | Time-limited, e.g. 6 months free | No, shown only |

Rules: a perk's count is its active edges plus one if you pay for it
directly. A count of 2 or more is an overlap. The saving is the direct price
of every overlapped item you pay for, priced at its cheapest verified tier, so
it is a floor. Items with no public price count as included but add nothing.

## Run it

Needs Node 22+.

```bash
npm install
npm run dev          # Vite + the Worker in workerd, http://localhost:5173
npm test             # unit tests: reach, state, freshness check, Worker routes
npm run test:e2e     # Playwright, desktop + mobile, against a production build
npm run validate     # catalogue schema and integrity
npm run check-sources  # run the freshness check against live pages (read-only)
npm run build
```

## Deploy (Cloudflare, one-time)

unbundle is one Cloudflare Worker: it serves the React app as static assets,
answers `/api/*`, rewrites share-link previews on `/s/*`, and runs the
freshness check on a cron.

1. Workers & Pages → Create → Import a repository → pick this repo.
2. Build command `npm run build`; deploy command `npx wrangler deploy` (the default).
3. Save and Deploy. The `FRESHNESS` KV namespace is created on first deploy
   (wrangler 4.45+ automatic provisioning). If that fails, create one by hand
   and add its `id` to `wrangler.jsonc`.

Every push to `main` then ships.

Optional: add a `GITHUB_TOKEN` secret (issues: write) so the daily check
opens an issue when a quoted sentence disappears from a source page.
Without it, problems show on `/status` only. `SOURCE_BATCH` (default 40) sets
how many sources each cron run checks, which keeps each run under the Workers
subrequest limit.

## Contributing

Corrections and new perks are the most valuable contributions. Every change
needs the provider's own page and the exact sentence that proves it. Read
[CONTRIBUTING.md](CONTRIBUTING.md); the short version:

1. Edit `data/catalogue.json`.
2. Add `sourceUrl`, the exact `quote` and today's `checkedAt` to every edge you touch.
3. `npm run validate && npm test`.
4. Open a PR. CI checks the schema; a person checks the quote.

Can't code? [Report a wrong perk](../../issues/new?template=wrong-perk.yml) or
[suggest one](../../issues/new?template=new-perk.yml).

## Project layout

```
data/catalogue.json     plans, perks, edges: the source of truth
data/schema.ts          Zod schema, run at build
research/2026-12-08/    raw verification findings, demand report, merge script
src/lib/reach.ts        pure function: selections -> lit, counts, saving
src/graph/              layout, SVG edges, nodes
src/panels/             savings panel, perk sheet, search, sheet
worker/index.ts         Hono routes and scheduled() handler
worker/sources.ts       freshness check (fetch, normalise, find quotes)
tests/unit/             Vitest
tests/e2e/              Playwright
```

## Disclaimer

unbundle is not affiliated with any provider. Brand names are used only to
identify services; there are no logos or brand colours. Offers change: check
the provider's terms before you cancel anything. This is not financial advice.

## Licence

Code: [MIT](LICENSE). Catalogue and research: [CC BY 4.0](data/LICENSE.md).
