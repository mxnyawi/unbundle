# unbundle

**See which UK subscriptions you already get free through the plans you pay
for, and where you pay twice.** Free, no sign-up, no bank linking.

<img src="docs/screenshot-landing.png" alt="The unbundle front page. Plans are grouped as TV, bank account, phone and subscriptions. Beside them, the answer: what those plans already include, and Netflix marked as paid twice." width="100%">

## What it finds

Every figure below comes from the app itself and every perk has a source
on the provider's own page.

<table>
  <tr>
    <td width="50%"><img src="marketing/out/1-netflix-three-times.png" alt="Netflix paid for three times: through EE All Rounder, Sky Ultimate TV and on its own. £7.99 a month you can save."></td>
    <td width="50%"><img src="marketing/out/2-sky-two-streamers.png" alt="Sky Ultimate TV includes Netflix and Disney+. Paying for them as well costs £179.76 a year."></td>
  </tr>
  <tr>
    <td>Netflix through your phone, your TV and on its own.</td>
    <td>Two streamers Sky Ultimate TV already includes.</td>
  </tr>
  <tr>
    <td><img src="marketing/out/3-apple-one-through-ee.png" alt="EE Full Works lets you pick Apple One as your extra. Paying for it as well is £18.95 a month twice."></td>
    <td><img src="marketing/out/4-bank-account-membership.png" alt="Monzo Max includes eight extras. Paying for Uber One as well is £4.99 a month twice."></td>
  </tr>
  <tr>
    <td>A phone plan that lets you pick Apple One.</td>
    <td>A bank account with eight extras.</td>
  </tr>
</table>

## Four ways in

**The front page (`/`)** is a quick check. Tap a plan and what it includes
comes out of it, into your answer: what's yours already, what you pay for
twice, how much that is a year, and the provider's own page for cancelling.
Search finds any plan that isn't on the page.

**The full checker (`/check`)** draws every plan, membership and perk. Lines
light up from what you pay for, chains included (bank → Uber One → Disney+),
and anything you get twice turns orange. Point at any plan to trace what it
would bring before you choose it. On a phone or a small laptop it becomes
short trees you can tap into for the proof. Not sure where to start? It has
an example, which is never saved as yours.

<table>
  <tr>
    <td width="58%"><img src="docs/screenshot-desktop.png" alt="The full checker on a laptop: Monzo Perks and Sky Ultimate TV selected, lines lit to their perks, Disney+ and Uber One marked as paid twice, £11.98 a month."></td>
    <td width="21%"><img src="docs/screenshot-mobile-results.png" alt="The checker on a phone: Netflix paid for three times, through EE All Rounder, Sky Ultimate TV and directly."></td>
    <td width="21%"><img src="docs/screenshot-mobile-sheet.png" alt="Netflix's sheet on a phone: you have it three times, with the proof for each plan that includes it."></td>
  </tr>
</table>

**The cheapest mix (`/mix`)** works the other way round. List what you want
and it finds the cheapest set of plans that covers it all, counting what you
already pay for as free.

<img src="docs/screenshot-cheapest-mix.png" alt="The cheapest mix for Netflix, Disney+, Apple Music and Uber One, for someone already on EE All Rounder: £19.15 a month." width="360">

**A page for each plan (`/plans`, `/plans/sky-ultimate-tv`)** answers "what
does this plan include?" with everything inside it, what that would cost on
its own, the provider's own words, and the other plans that bring the same
things. Say you pay for one of them too and it shows what you'd save. The
Worker writes these pages out in full, so they can be read, and found by a
search engine, with no script.

**A page for each subscription (`/with/netflix`)** is the other way round:
every plan that includes it, lets you pick it or offers it with conditions, with
the provider's own words. **Two plans side by side
(`/compare/ee-all-rounder-vs-ee-full-works`)** shows what separates them. The
pairs are listed by hand in `src/lib/compare.ts`, which says when one belongs.
Any address with nothing at it is a real 404, and
`/status` asks search engines not to list it. `www` and plain `http` lead to
https://unbundle.uk (`movedTo` in `worker/index.ts`).

<img src="docs/screenshot-plan.png" alt="The page for Sky Ultimate TV. Lines run from the plan to Netflix, Disney+, discovery+, hayu and HBO Max. Netflix is marked as paid twice: £7.99 a month, £95.88 a year.">

## Why you can trust it

- Your selections stay in your browser, and in a share link only if you
  send one.
- Every perk links to the page that proves it, with the exact quote and a
  "checked N days ago" date.
- A scheduled job re-reads every source page several times a day and
  corrects or takes down claims that change. Every change is on `/status`.
- No cookies and no tracking. The only metrics are anonymous daily counts,
  shown on `/status`.
- Open source (MIT); the catalogue is open data (CC BY 4.0).

> **Status:** v1. 25 providers, 51 plans, 34 perks, 136 inclusions, all
> verified against providers' own pages on 8 December 2026. Every quote is
> word for word from its page. See
> [docs/VERIFICATION.md](docs/VERIFICATION.md) for what was checked and what
> is still open, and [docs/DEMAND.md](docs/DEMAND.md) for the demand research.

## For AI agents

The tools draw nothing without a script, so the Worker also serves the same
catalogue in forms an AI agent can read (`worker/agents/`). All of it is
public and read-only, with no key and no sign-in, and every line carries the
provider's page, the quoted words and the checked date.

| Address | What it is |
|---|---|
| `/llms.txt`, `/llms-full.txt` | An overview, and the whole catalogue as Markdown |
| `/`, `/check`, `/mix`, `/plans`, `/plans/<id>`, `/with/<id>`, `/compare/<one>-vs-<other>` with `Accept: text/markdown` | The page as Markdown |
| `/.well-known/search?q=` | Search by plan, provider, kind or subscription; Markdown results |
| `/mcp` | An MCP server (Streamable HTTP): `search`, `get_plan`, `find_plans_including`, `check_plans` |
| `/api/catalogue`, `/openapi.json` | The catalogue as JSON, and its description |
| `/robots.txt`, `/sitemap.xml` | Every crawler is allowed, AI crawlers by name |
| `/<key>.txt` (`public/`) | The public IndexNow key. It lets us tell Bing and others which pages are new; it is not a secret |
| `/.well-known/api-catalog`, `/.well-known/agent-skills/index.json`, `/.well-known/mcp/server-card.json`, `/.well-known/ai-catalog.json` | Where agents discover the above |

`check_plans` runs `reach()`, so an agent gets the same sums as the site.
The cheapest mix is not offered to agents: its exact search is sized for a
browser, not for a Worker request on the free plan. It stays at `/mix`.

`robots.txt` says pages may be used for search and to answer questions
(`Content-Signal: search=yes, ai-input=yes`). It says nothing about training
AI models. To state a choice, add `ai-train=yes` or `ai-train=no` to `SIGNAL`
in `worker/agents/discovery.ts`.

Nothing is published for sign-in, payments or an agent of our own
(OAuth metadata, an A2A card): the site has none, and a missing
`/.well-known` file answers 404. Check the result at
[isitagentready.com](https://isitagentready.com/).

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
| `pickOne` | One of a named group (EE Inclusive Extras, O2 Ultimate Extra) | Yes, but only one per group (the most valuable, or the one you picked) |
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
npm test             # unit tests, then the Worker inside workerd (real KV, Durable Object, cron)
npm run test:e2e     # Playwright, desktop + mobile, against a production build
npm run validate     # catalogue schema and integrity
npm run check-sources  # check every claim against its live page (read-only)
npm run build
npm run preview:page # the whole app in one file, dist/preview/index.html, to show before a deploy
```

## Deploy (Cloudflare, one-time)

unbundle is one Cloudflare Worker. It serves the React app as static assets,
answers `/api/*`, rewrites share-link previews on `/s/*`, and runs the
refresh job on a cron. Everything fits in the Workers Free plan.

1. Workers & Pages → Create → Import a repository → pick this repo.
2. Build command `npm run build`. Deploy command `npx wrangler deploy` (the
   default). Without the build command, the deploy fails because `dist/`
   does not exist yet.
3. Save and Deploy. The `FRESHNESS` KV namespace is created on first deploy
   (wrangler 4.45+ automatic provisioning). If that fails, create one by hand
   and add its `id` to `wrangler.jsonc`. The `AI` binding (Workers AI) and
   the `METRICS` Durable Object (SQLite, free plan) need no setup.

Every push to `main` then ships.

Builds for preview branches are off (Settings → Builds → Previews Base).
GitHub's checks already test every pull request. To turn previews on, the
preview build must run `npm run build` before `npx wrangler preview`,
because the build writes the asset folder into the Worker config. Without
the build, Wrangler stops with "The `assets` property in your configuration
is missing the required `directory` property". The Previews Base tab's
Build and Preview commands did not do this in December 2026, so check the
build log first. `wrangler.jsonc` already has the `previews` block. It gives
each preview its own `METRICS` namespace and no KV store, so a preview shows
its branch's bundled catalogue and never touches production data. Cron
triggers never run in previews.

### How the site stays current

Every 10 minutes the Worker reads two source pages (`SOURCE_BATCH`), so each
of the ~50 pages is read several times a day.

1. It fetches the page once, with an honest user agent
   (`unbundle-freshness/1.0`). Three failed reads in a row and the page is
   marked for a person. It never retries around a block.
2. A claim whose quote is still on the page is confirmed, and its "checked"
   date moves to today. PDFs are converted with Workers AI `toMarkdown`.
3. If a quote has gone, a first model (`AI_MODEL`, default
   `@cf/google/gemma-4-26b-a4b-it`) reads the page and proposes new wording,
   and a new price if the price changed. A proposal survives only if its
   quote is on the page word for word, an edge's quote names the perk, and
   every price it sets appears in its quote.
4. A second model from another family (`AI_VERIFY_MODEL`, default
   `@cf/meta/llama-3.3-70b-instruct-fp8-fast`) then reads the same page. It
   is asked whether the page says what the change claims, and to read each
   price itself. It is never told the first model's number. A change goes
   live only if it agrees, and a price only if both read the same figure.
5. What the reviewer rejects goes back to the first model once, with the
   reason. If they still disagree, nothing changes and the log says
   "Models disagreed". No answer from the reviewer also means no change.
6. About once a week per page, the first model also looks for what we do not
   list: perks a plan includes, choices, trials, new-customer offers, perks
   we have never heard of, and new plans from the same provider. Each kind
   has its own word-for-word test (a trial needs its length in the quote, a
   new plan needs its price) and then needs the reviewer's agreement. A name
   close to one we already list, a lone choice, or a price more than three
   times the old one is logged as a suggestion instead.
7. A claim the job has read at least once is taken down once a page we could
   read has lacked it twice, 14 or more days apart. It comes back if the
   wording returns. A quote the job has never managed to read stays, and
   goes to a person through `/api/health` when its last check is 60 days old. A page that refuses
   three times is left for a person and asked again once a day at most.
8. A page that redirects to a new address on its own site, three reads in a
   row, with every claim still proved there, is read at the new address.
9. The result is validated against the schema before it goes live. It is
   stored in KV and put into the page HTML, so visitors get today's data
   with no extra request. If the stored copy cannot be used, the site serves
   the copy in git, and `/api/health` and `/status` say so and why.

Share-link preview images are kept in the edge cache, never in KV, so no
flood of made-up links can use up the store's daily writes. Pages carry a
content security policy and send no path in the `Referer` header. `npm run
build`, which Cloudflare runs on every deploy, runs the unit tests first, so
a failing test stops the deploy.

Corrections only apply while the claim in git is unchanged. Once a person
edits it, their edit wins. Model use is capped at `AI_DAILY_CALLS` (80 in
`wrangler.jsonc`) calls a day for both models together. A changed page costs
two calls and at most four. Each run uses about 3ms of CPU (one run a day, about 8ms).

### Running without anyone watching

Set the repository variable `SITE_URL` to `https://unbundle.uk`, and allow
GitHub Actions to create pull requests (Settings > Actions > General). Two
workflows then do the rest:

- **Sync live data**, weekly. Copies what the job learned into
  `data/catalogue.json`, validates and tests it, opens a pull request and
  merges it. Cloudflare deploys the merge. It is left open, and you get an
  email, only if more than 12 claims were taken down in one go. Set the
  variable `SYNC_AUTO_MERGE` to `off` to review every sync yourself. If
  `main` requires reviews or status checks, add a `SYNC_TOKEN` secret (a
  fine-grained token with contents and pull requests write).
- **Watch the live site**, daily. Reads `/api/health`. If its `attention`
  list is not empty it opens an issue saying what is wrong and what to do,
  and fails so GitHub emails you. One problem is one email; the issue
  closes itself when the list is empty.

The `attention` list is the whole of the owner's job. It holds only:

| Code | Meaning |
| --- | --- |
| `stalled` | The job has not run for three hours. |
| `unpublished` | The live data has not rebuilt for two days. |
| `store` | The KV store cannot be read. |
| `models` | Six model calls in a row gave no usable answer. |
| `blocked` | A page that refuses automated reads was last checked by hand 60 or more days ago. |
| `unreadable` | A quote the job has never managed to find on a page it can open, last checked by hand 60 or more days ago. |

What still needs a person, by design: pages that refuse the job (it never
works around a refusal), and providers or source pages that are not in the
catalogue yet. The job only reads pages the catalogue already cites.

Optional:

- Give the Worker a `GITHUB_TOKEN` secret (a fine-grained token with
  issues: write on this repo; `npx wrangler secret put GITHUB_TOKEN`) so the
  job opens an issue when it cannot repair a quote on its own. This is a
  Cloudflare secret, not a GitHub Actions one.

Locally, `npm run dev` and the tests run without a Cloudflare account. The AI
binding is left out, so PDFs are skipped. Set `UNBUNDLE_REMOTE=1` to use your
account's Workers AI in dev.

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
src/lib/tree.ts         pure: the reach result arranged as trees for phones
src/lib/best.ts         pure: cheapest set of plans covering a wish list
src/lib/headline.ts     pure: the one figure to lead with
src/lib/trace.ts        pure: what a plan or perk connects to, for the graph
src/lib/plan-page.ts    pure: what a plan's own page says, in words
src/lib/groups.ts       TV, bank account, phone, subscriptions: shared by every page
src/hooks/              the unbundling motion, clear and undo, media queries
src/graph/              desktop graph: layout, SVG edges, nodes
src/phone/              phone layout: plan chips and card trees
src/panels/             savings panel, perk sheet, search, cheapest mix, sheet
src/Landing.tsx         the front page: a quick check that leads to both tools
src/pages/              every plan, and a page for each: drawn by the Worker and the browser
worker/pages.tsx        writes those pages out as HTML, with their titles and addresses
worker/index.ts         Hono routes, live catalogue, scheduled() handler
worker/refresh/         the refresh job: fetch, claims, AI checks, live overlay
scripts/                validate, check-sources, requote, add-claims, pull-live,
                        share images (build-og-*), README screenshots (screenshots.cjs),
                        the one-file preview (preview/)
worker/og/              share-link preview images
marketing/              five feed images from the front page's real answers (DESIGN.md)
tests/unit/             Vitest in Node
tests/workers/          Vitest inside workerd (@cloudflare/vitest-plugin)
tests/e2e/              Playwright
```

## Disclaimer

unbundle is not affiliated with any provider. Brand names are used only to
identify services; there are no logos or brand colours. Offers change: check
the provider's terms before you cancel anything. This is not financial advice.

## Licence

Code: [MIT](LICENSE). Catalogue and research: [CC BY 4.0](data/LICENSE.md).
