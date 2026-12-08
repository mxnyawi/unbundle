# Is there demand for unbundle?

Researched 8 December 2026. This is the short version; the full report has a
source link and date beside every number:
[`research/2026-12-08/demand.md`](../research/2026-12-08/demand.md).

## Verdict

**Real but narrow.** There is strong evidence that the problem exists, but only
weak, indirect evidence that people want a tool for it. Expect a one-time
"what do my plans already include?" check that gets shared sometimes, not a
habit. Most visitors won't find a double payment. Those who do will typically
save £60 to £170 a year.

## Evidence for

| Signal | Figure | Source |
|---|---|---|
| Bundled supply is growing | 25% of paid video subscriptions were bought through a third party in 2026, up from 20% in 2025 | Deloitte Digital Consumer Trends, 6 Jul 2026 |
| Households stack services | 2.86 TV and film subscriptions per household; 52% of homes have two or more streaming services | Deloitte 2026; Barb Q3 2026 |
| People don't know their perks | 63% of mobile customers are unaware of the perks in their contract | Uswitch/Opinium, 2023 |
| People don't use their perks | About a third of Which? members with bank-account perks use them more than a few times a year | Which?, Dec 2025 |
| People search this way | UK autocomplete for "am I paying twice for" suggests Netflix, TNT Sports, Disney+, Spotify, NOW TV. "free disney plus with" suggests Uber One, then Sky. "subscriptions included with" suggests Revolut Metal | Google autocomplete, 8 Dec 2026 (a proxy, not volume) |
| Nothing does this today | Every UK tool starts from what you're charged (Emma, Snoop, bank apps) or from one service ("how to get Disney+ free"). None starts from the plans you hold | Survey of 15 tools and guides |
| The money is real | £1.6bn a year on unwanted subscriptions; cancelling one saves £14 a month on average | GOV.UK, 9 Aug 2026 |

## Evidence against

| Risk | Detail |
|---|---|
| Doubling up is often deliberate | People keep their own accounts for profiles and recommendations. Only 32% call paying twice wasteful (Nationwide, via Verge, Jan 2026; primary source not found) |
| Providers block some overlaps | Monzo starts its Uber One only after yours ends. Uber's Disney+ offer excludes existing subscribers |
| Overlaps are small and uncommon | A typical overlap is one £5 to £9 service. Only 34% pay for even one service they rarely use |
| Perks change monthly | In four months: Monzo prices up, BT ended free TNT Sports, Uber's Disney+ offer runs between fixed dates. Stale data is worse than none |
| Little reason to come back | It's a one-shot audit, and with no sign-up there's no way to send a reminder |
| Easy to copy | A bank or Emma could add "your plan already includes X" cheaply |
| Regulation helps only partly | The DMCC Act subscription rules (January 2027) exempt banking and telecoms, the plans unbundle starts from |

## What was not verified

Reddit, the MoneySavingExpert forums and the Sky Community forum refused
automated access, so this research has **no verified forum threads or
engagement counts**. Blocked Sky forum titles such as "Am I paying twice for
Netflix?" suggest the confusion recurs, but they were not opened. No keyword
volumes were available. Someone should search Reddit and MSE by hand before
launch.

## What the build changed because of this

1. **Lead with what's already included.** The panel now shows what your
   included perks are worth each month (a floor, at the cheapest tier). A
   double payment is the shareable highlight, not the only result. Share
   previews use the included value when there's no double payment.
2. **Tiers, eligibility and end dates are first-class.** Every edge can carry a
   tier, a condition and an `expiresAt`, and the perk sheet shows them.
3. **Freshness is automated.** A daily quote check runs, `/status` is public,
   and "Report a wrong perk" opens a pre-filled issue.

## Recommended next steps

1. **Validate cheaply before growing the catalogue.** Track the share of
   sessions that select at least one plan, and the share that find at least
   one overlap. Kill threshold from the research: if under ~2% of sessions
   find a "paying twice" result and few links are shared, pivot to reminders
   for free perks that turn into paid subscriptions (the Uber One and Disney+
   pattern).
2. **Add one search-friendly page per parent plan** ("What does Sky Ultimate
   TV include?"), matching the provider-first queries people already type.
3. **Launch around January 2027**, when the new subscription rules start and
   people do their January money clear-out. Pitch money journalists, and post
   on Monzo Community and r/UKPersonalFinance after checking those forums by
   hand.
4. **Fill the gaps in [VERIFICATION.md](VERIFICATION.md)**, Club Lloyds and
   Revolut first: they are high in search demand and missing from v1.
