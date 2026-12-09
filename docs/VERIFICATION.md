# Data verification, 8 December 2026

Before the first catalogue shipped, every claim in the PRD and every plan in the
v1 seed set was checked against the provider's own pages. This file records
what was checked, what changed, and what is still open. The raw findings,
with the exact quote for every claim, are in
[`research/2026-12-08/`](../research/2026-12-08/).

## Method

- Four research passes: banks, mobile and TV, memberships and direct
  prices, and cancel pages.
- Rule: a claim counts only if it was read on the provider's own domain on
  8 December 2026, with the exact sentence quoted. News articles and resellers
  could point the way but were never used as the source.
- Anything a site blocked was marked unverified. Nobody tried to get round a
  block.
- [`merge.py`](../research/2026-12-08/merge.py) imports only verified
  claims into `data/catalogue.json`. Every edge carries `sourceUrl`, `quote` and
  `checkedAt`.

## Result

| | Count |
|---|---|
| Providers | 20 |
| Plans | 45 |
| Perks | 32 |
| Inclusions (edges), all verified | 124 |
| Claims dropped as unverified or duplicate | 17 (listed in [`dropped.json`](../research/2026-12-08/dropped.json)) |
| Official cancel pages verified | 11 of 17 services |

## PRD claims, checked

| PRD claim | Finding | Catalogue |
|---|---|---|
| "An annual Uber One membership includes a year of Disney+, found only in the app" | **Partly wrong.** It is a time-limited promotion (to 24 May 2027) for annual members billed by Uber. It covers 12 months of Disney+ Standard. **Only new or returning Disney+ subscribers qualify**, so someone already paying for Disney+ cannot use it. You claim it in the app, but the code is redeemed on disneyplus.com, and it rolls into paid Disney+ afterwards. | `conditional: newCustomer` with an end date. Shown, never counted as a saving. |
| "Sky Ultimate TV also includes Disney+" | **True, with a tier.** It is Disney+ Standard with Ads. Ultimate also includes Netflix Standard with adverts, HBO Max Basic with Ads, hayu and discovery+. The £24 price is for new customers; the offer listed ends 9 Dec 2026. Sky Essential TV does **not** include Disney+. | `included`, tier recorded. |
| "Monzo Perks includes Uber One" | **True.** It is an annual membership, also on Max. If you already pay for Uber One, Monzo's starts when yours ends, so a double payment lasts only until your renewal. | `included`, with that note. |
| Monzo Perks price shown in the mockup (£9) | **True from 2026.** Perks rose from £7 to £9 and Max from £17 to £19 (new customers from 13 Aug 2026). | £9.00 and £19.00 |
| "Monzo Perks: Greggs treat, Railcard" | **True.** Perks now also include a monthly Vue ticket and YouTube Premium Lite. The Railcard comes through Trainline; a fee applies if you cancel Perks after claiming it. | `included` |
| "Club Lloyds: pick one, including Disney+" | **Unverified.** Every lloydsbank.com page refused automated access. Secondary sources say the Disney+ option is Standard with Ads for 12 months. | **Not in v1.** Needs a person to check. |
| "EE Inclusive Extras: pick one" | **True, but the lists differ by plan.** All Rounder: Apple Music, Apple TV, Netflix (Standard with adverts), Google AI Plus. Full Works: Apple One, Netflix Premium, TNT Sports, Xbox Game Pass Ultimate, Google AI Pro. Disney+ is **not** an option. Swappable every 30 days. | `pickOne`, two groups |
| "O2 includes Disney+ / Prime" | **Only on the Ultimate plan**, which includes one Extra for the life of the plan: Disney+ Premium, Prime or Cafeyn. Classic and Plus get 3 or 6 months free, then it becomes paid. O2 has **no** Netflix or Spotify extras. | Ultimate `pickOne`; Classic and Plus `trial` |
| "Vodafone Entertainment includes streaming" | **True.** You choose Disney+ Standard or Amazon Prime once, for the 24-month contract. Netflix, Spotify and NOW are no longer included. | `pickOne` |
| Revolut Premium, Metal, Ultra perks | **Unverified.** revolut.com refused automated access on every page. | **Not in v1.** Needs a person to check. |
| Virgin Media includes Disney+ | **False.** Disney+ costs extra; only Netflix Standard with adverts is included. | Netflix only |
| Amazon Prime includes Deliveroo Plus | **True, Silver tier**, for at least 12 months while you keep Prime. | `included`, tier Silver |
| Uber One price | £4.99 a month or £49.99 a year on Uber's own page. Figures of £5.99 or £59.99 found in search results could not be confirmed. | £4.99 / £49.99 |

## How it changes the product

1. **The mockup's £14.98 becomes £11.98.** The default scenario is Monzo
   Perks and Sky Ultimate TV, paying Uber One and Disney+ directly. The
   mockup counted Disney+ three times (Sky, Uber One, direct), but the Uber One
   route excludes current Disney+ subscribers. With real data Disney+ is ×2
   (£6.99, the Standard with Ads floor) and Uber One is ×2 (£4.99). The unit
   tests keep the mockup's figure on a fixture so the engine stays checked
   against the approved design.
2. **Tiers matter.** Bundles mostly include the cheapest tier with adverts.
   The catalogue keeps one node per service (Disney+, Netflix, HBO Max), records
   the tier on each edge, and prices the service at its cheapest verified tier.
   The saving shown is therefore a floor.
3. **"Paying twice" is often temporary or blocked by the provider.** Monzo
   queues Uber One behind an existing membership, and Uber excludes existing
   Disney+ subscribers. The perk sheet says so.
4. **Several prices have no trustworthy public figure.** Paramount+ (reseller
   page only), discovery+ and TNT Sports (2025 press only), Deliveroo Plus (the
   FAQ contradicts itself) and Railcards (many types) count as included but add
   £0 to the saving until someone verifies a price.

## Still open: needs a person

These pages refuse automated requests, and the PRD rules out scraping around a
block. Each needs a contributor to read the page in a browser and open a PR
with the quote.

- [ ] Club Lloyds lifestyle benefits (Disney+, cinema, magazines, Gourmet Society)
- [ ] Revolut Plus, Premium, Metal, Ultra: prices and partner subscriptions
- [ ] Halifax Reward
- [ ] Prime Video standalone price; YouTube Premium prices (the page renders with JavaScript)
- [ ] Just Eat+ (blocked)
- [ ] Prime for Young Adults including Deliveroo Plus
- [ ] EE TV Full Works including NOW Cinema (EE and BT pages disagree)
- [ ] Three Value SIM including Paramount+ (the price guide and FAQ disagree)
- [ ] Cancel pages for Xbox, Audible, Amazon Prime, Clubcard Plus, Paramount+, discovery+ UK
- [ ] Sky cancel steps (the help page has headings only)

## Second pass: every quote verbatim (same day)

A full audit checked every claim, not only the edges, against its live page.
It found 92 whose quote was a researcher's note, a paraphrase, or two
passages joined together, so no automated check could confirm them.
`research/2026-12-08/requote.json` replaces each with words from the page.
`scripts/requote.ts` fetched every page and refused any quote it could not
find. All 74 changes passed. Along the way:

- Monzo Max edges now cite the Max help page, which names each perk.
- Vodafone's "YouTube Premium, 2 months on us" ran from 28 August 2025 to
  29 July 2026. It has ended, so it is gone.
- Audible's £5.99 and Barclays Premier's £0 are not stated in words on their
  pages, so both prices are now unknown rather than assumed.
- EE's plan prices come from the price guide table ("£36 to £118" is All
  Rounder's row). The table's column headings do not survive text
  extraction, so a person matched each row to its plan.

`npm run check-sources` then passed on every page except Uber One, which
answered HTTP 406. That turned out not to be a refusal (see the review
below).

## Five more providers (same day)

To reach the PRD's 25 providers, `research/2026-12-08/additions.json` adds
American Express (Platinum: The Times digital, Calm Premium, travel
insurance), Microsoft Xbox (Game Pass Ultimate and PC Game Pass include EA
Play; Ultimate also includes Ubisoft+ Classics), NOW (the Entertainment &
HBO Max plan), Santander (Edge Explorer insurance, Edge Student Railcard) and
Ulster Bank (ufirstgold). `scripts/add-claims.ts` checked all 20 quotes on
the live pages before writing. Game Pass Ultimate moved from a perk to a
plan, because it now includes perks of its own.

Two first impressions were wrong and were corrected from the pages:
- NOW's standard Entertainment membership does not include HBO Max. Only the
  £9.99 "Entertainment & HBO Max" plan does.
- Xbox's heading lists Fortnite Crew, but the "included" sentence names only
  EA Play and Ubisoft+ Classics, so Fortnite Crew is not claimed.

Two seed-set providers are still not in the catalogue. Revolut answers
automated requests with HTTP 403. Club Lloyds (with Halifax and Bank of
Scotland) answers with an error page served as HTTP 200. Both stay on the
list below for a person. The refresh job now treats such error pages as a
refusal, so it never takes claims down on the strength of a page it could
not really read.

## Review: rules the build now enforces (same day)

A full review re-read all 56 source pages. Every quote is on its page. It
also turned four habits into rules that `npm run validate` and the refresh
job both enforce:

- A price needs its proof. A plan or perk with a price must carry a quote
  that states that figure, the yearly one too. "£0" needs "no monthly fee".
- An inclusion's source must be on the provider's own site or the perk's own.
- A redirect to another site counts as a page we could not read.
- Only "pick one" edges take `group` and `picks`; a group's edges must agree.

What the review changed in the data:

- **Uber's HTTP 406 was not a block.** Uber answers 406 to a request that
  says it accepts anything, and its robots.txt allows both pages. Asking for
  `text/html` in British English, still under our own name, gets the page.
  Both Uber quotes are confirmed, the Disney+ terms give the same end date
  (24 May 2027), and the Uber One page has moved to `/gb/en/uber-one/`.
- **35 inclusions were requoted** with one passage each. Quotes of two or
  three words ("Breakdown cover", "Tastecard membership.") and quotes that
  joined two passages with "..." are gone. NatWest and RBS inclusions now
  quote the row that names the account and its fee with the benefit.
- **YouTube Premium Lite has no price.** The £7.99 was Monzo's figure, not
  YouTube's, and YouTube's own page shows no price without JavaScript. It is
  treated like discovery+, whose price Sky states: included, adding £0.
- `npm run validate` now warns about any quote of under four words or one
  that joins passages.

Still open:

- [ ] Revolut (HTTP 403), Lloyds, Halifax and Just Eat (an error page) refuse
  automated requests under any honest name. These are real blocks, and we do
  not disguise the reader to pass them. A person reads them in a browser.
- [ ] Sky's £24 and £15 are new-customer prices on an offer that ends on
  9 December 2026. The refresh job will flag the quote when it changes.
- [ ] audible.co.uk now redirects to another site. It carries no claim.

## Freshness from here

- Every edge shows "checked N days ago" in the app.
- The Worker re-reads every source page several times a day and keeps the
  live site current on its own (see "How the site stays current" in the
  README). Every change it makes is listed on `/status`.
- A quote it cannot repair is flagged on `/status`. With `GITHUB_TOKEN` set,
  it also opens an issue. The claim is taken down once a page we could read
  has lacked it twice, 14 or more days apart. One bad read followed by
  refusals takes nothing down.
- A source that fails three times is marked for a manual check. The job never
  retries around a block.
- Run the same check locally with `npm run check-sources`.

## Two models, no reviewer (same day)

The job now runs without a person approving its changes.

- **Second opinion.** A second model from another family reads the same page
  and must agree with every change the first proposes. For a price it reads
  the figure itself and is never told the first model's. A change goes live
  only when the quote is on the page word for word, the quote states the
  price, and both models read the same number.
- **Feedback loop.** A rejected change goes back to the first model once,
  with the reviewer's reason. Still rejected, it is logged as "Models
  disagreed" and nothing changes. No reviewer answer also means no change.
- **Discovery.** With the same two checks the job may add choices, trials
  (the length must be in the quote), new-customer offers, perks it has not
  seen (the name must be in the quote) and new plans of a provider we list
  (the price must be in the quote). Near-duplicates of names we list, lone
  choices, and prices over three times the old one stay suggestions.
- **Moved pages.** A redirect within the same site, seen three reads running
  with every claim still proved, updates the source address.
- **Git follows.** The weekly sync validates, tests and merges itself. It
  waits for a person only if more than 12 claims were taken down at once.
- **Alarm.** `/api/health` lists what needs a person. A daily workflow reads
  it, opens an issue and emails the owner. See "Running without anyone
  watching" in the README.

Not tested against the real models here: this environment has no Workers AI
account. The loop is covered by unit tests with stand-in models. The first
days of `/status` after deploy are the real test; watch for "Models
disagreed" entries, which show the reviewer doing its job.

Still for a person: Revolut, Just Eat, Lloyds and Halifax (they refuse the
job, so their claims are due a check by hand every 60 days), and any provider
or source page the catalogue does not cite yet.

## First day live (2026-12-09)

- The job could not find four price quotes it was given: EE All Rounder, Full
  Works and Full Works Plus, and Three Complete SIM. All four are cells of
  PDF price tables. The local check reads PDFs with `unpdf` and found them;
  the Worker reads them with Workers AI `toMarkdown`, which lays tables out
  differently. The prices were never shown to be wrong.
- So the take-down rule now needs proof of a change: the job must have read
  the quote once before losing it. A quote it has never read stays live and
  goes to a person through `/api/health` (`unreadable`) when its last check
  by hand is 60 days old.
- `/api/status` now gives, for each missing quote, the text the job read
  nearest to it (`near`), so the quote can be rewritten the way the job
  reads the page.
