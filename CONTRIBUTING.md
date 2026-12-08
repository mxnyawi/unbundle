# Contributing to unbundle

Thank you. The catalogue is what makes unbundle useful, and it goes stale
fast, so a one-line correction with a good source is the most valuable PR you
can send.

## The rules for catalogue changes

1. **Use the provider's own page.** It can be a product page, help centre or
   terms PDF on the provider's domain. News articles, comparison sites and
   resellers can point you to the right page, but they are never the
   `sourceUrl`.
2. **Quote it exactly.** `quote` is the sentence from that page that states the
   inclusion or the price, copied word for word. If you need two fragments,
   join them with `...`. The daily check looks for each fragment.
3. **Date it.** Set `checkedAt` to the day you read the page.
4. **No invented prices.** If the provider doesn't publish a clear monthly
   price, use `null`. The perk still shows as included; it just adds £0 to
   the saving.
5. **Record the tier and the conditions.** "Disney+" is not enough: is it
   Standard with Ads? For new customers only? Annual plans only? Until a date?
   Use `tier`, `kind`, `condition`, `duration` and `expiresAt`.
6. **Don't get round blocks.** If a site refuses automated access, read it
   in your browser. Don't add scraping workarounds.

## Shapes

```jsonc
// a plan: something people pay for
{ "id": "monzo-perks", "providerId": "monzo", "name": "Monzo Perks",
  "priceMonthly": 900, "priceAnnual": null,            // pence
  "cancelUrl": "https://…", "sourceUrl": "https://…",
  "quote": "…£9 a month…", "checkedAt": "2026-12-08", "featured": true }

// a perk: something people receive
{ "id": "disney-plus", "name": "Disney+", "directPriceMonthly": 699,
  "directPlanName": "Disney+ Standard With Ads", "sourceUrl": "https://…",
  "checkedAt": "2026-12-08" }

// an edge: one inclusion
{ "from": "sky-ultimate-tv", "to": "disney-plus", "kind": "included",
  "tier": "Standard with Ads", "sourceUrl": "https://…",
  "quote": "…", "checkedAt": "2026-12-08" }
```

Edge kinds: `included`, `pickOne` (needs `group`), `conditional` (needs
`condition`: `paidDirect`, `annualBilling`, `newCustomer`, `age18to24`),
and `trial` (needs `duration`). The schema is in `data/schema.ts`.

When a service comes in tiers, keep **one perk per service** and put the tier
on the edge. Set the perk's `directPriceMonthly` to its cheapest tier, so the
saving shown is never more than the real one.

## Before you open a PR

```bash
npm run validate   # schema and integrity
npm test           # unit tests
npm run check-sources -- <part-of-your-url>   # does the quote match the live page?
```

Describe in the PR what changed and paste the quote. A maintainer opens the
source and checks it before merging.

## Code changes

- `src/lib/reach.ts` stays pure and fully unit-tested. The UI never computes
  reachability itself.
- Motion answers a tap or explains a change; it never decorates. Every
  animation must become an instant change under `prefers-reduced-motion`.
- Keep the first-screen JavaScript under 150 KB gzipped (`npm run build`
  prints sizes).
- No logos, brand colours or stock photos.
- No analytics that identify people. No affiliate links.

## Reporting a wrong perk

Use the "Wrong perk" issue form. A link to the page that shows the current
terms is all we need.

## Conduct

Be kind and assume good faith. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
