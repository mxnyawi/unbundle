# unbundle: demand validation (UK), researched 2026-12-08

The question: is there real demand for a free, no-sign-up UK web app where you tap the plans you pay for (bank accounts, phone plans, Sky, Uber One, Prime...), it shows the subscriptions those plans already include, and it flags anything you also pay for directly?

How to read this report:
- Every figure has the page it came from and that page's date next to it. I opened every page cited as a source unless it is marked otherwise.
- **[UNVERIFIED]** means I saw the figure only in a search-engine summary or a secondary report and could not open the primary page.
- **[BLOCKED]** means the page refused automated access.
- Reddit (www.reddit.com and old.reddit.com) could not be fetched at all from this environment. MoneySavingExpert *forum* pages, the Sky Community help forum and several Advanced Television pages also returned HTTP 403. As a result, the qualitative social evidence is thinner than I wanted. Section 2 says exactly what could and could not be checked.

---

## 1. Size of the problem in the UK

### 1a. How many subscriptions people hold, and what they spend

| Metric | Figure | Source (date) |
|---|---|---|
| Active consumer subscriptions in the UK | ~155 million | GOV.UK, "PM starts roll out of everyday fixes..." (9 Aug 2026) https://www.gov.uk/government/news/pm-starts-roll-out-of-everyday-fixes-on-the-cost-of-living-ending-rip-off-discounts-and-subscription-traps |
| Average TV/film subscriptions per household | **2.86** (2.71 in 2025, 1.45 in 2018) | Deloitte Digital Consumer Trends 2026 UK press release (6 Jul 2026; n=4,150, fieldwork May 2026) https://www.deloitte.com/uk/en/about/press-room/digital-consumer-trends-over-a-third-of-consumers-believe-gen-ai-health-advice-is-always-accurate.html |
| Consumers with access to a paid video platform | 78% (record; 75% a year earlier) | Deloitte, same release (6 Jul 2026) |
| Households with at least one SVOD service | 21.0m (71%) in Q3 2026 | Barb data reported by Señal News (13 Nov 2026) https://senalnews.com/en/digital/uk-svod-households-surpassed-21-million-in-q3-2026 |
| Households with 2+ SVOD services | **15.4m (52%)**, up ~600k in a quarter | Same (13 Nov 2026) |
| SVOD penetration trend | 70% of households in Q1 2026, only +2pp since Q1 2022 ("largely plateaued") | Ofcom Media Nations 2026, via ISPreview (29 Jul 2026) https://www.ispreview.co.uk/index.php/2026/07/ofcom-subscription-streaming-services-in-uk-homes-have-plateaued.html |
| UK pay-TV + SVOD revenue | £11.4bn in 2025 (+£1bn). Ofcom says growth is now driven by price rises and **bundled offerings** | Same (29 Jul 2026) |
| Average number of subscriptions per person (survey) | 2.8; £65.50/month (£786/yr) | Aqua (credit-card brand) survey, n=2,000, Jun–Jul 2025 (published 31 Oct 2025) https://www.aquacard.co.uk/building-better-credit/subscription-spending-in-2025 |
| Average subscription spend (transaction data) | ~£38.18 per person per month | Monzo blog (31 Mar 2026) https://monzo.com/blog/spring-clean-subscriptions |
| Digital content & subscriptions card spend | +4.3% in 2025; **£378 per person** for the year | Barclays 2025 year-end review via InsightDIY (30 Dec 2025) https://www.insightdiy.co.uk/news/barclays-reveals-2025s-top-10-consumer-spending-trends/15925.htm |
| Film/TV streaming spend | ~£175–180/yr average. 67% pay for a film/TV subscription. The six biggest services ad-free cost £57.94/month | Barclays "streamflation" insight (Mar 2025) https://home.barclays/insights/2025/03/will-2025-be-the-year-consumers-act-on-streamflation |
| Household spend upper bound | "up to £1,200 a year" | Nationwide research reported by Verge Magazine (8 Jan 2026) https://vergemagazine.co.uk/uk-households-spend-up-to-1200-a-year-on-subscriptions-and-many-are-paying-twice/. I could not locate Nationwide's primary release **[primary UNVERIFIED]** |
| ONS | Family Spending FYE2025 (released 11 Jun 2026) has no streaming line. "Sports admission, leisure subscriptions, classes and equipment hire" rose 35% in cash terms | https://www.ons.gov.uk/peoplepopulationandcommunity/personalandhouseholdfinances/expenditure/bulletins/familyspendingintheuk/april2024tomarch2025 |

Estimates vary roughly twofold depending on method. Surveys say £65/month; Monzo's transaction data says £38/month. Survey numbers should be treated as upper bounds.

### 1b. Unused, unwanted and duplicate subscriptions

| Metric | Figure | Source (date) |
|---|---|---|
| Money spent on unwanted subscriptions (government estimate) | **£1.6bn/yr**. Nearly 10m of 155m subscriptions are unwanted, and cancelling one saves **£14/month** on average | GOV.UK (9 Aug 2026), link above |
| Unused subscriptions (Citizens Advice) | **£688m** in a year (up from £306m at end-2022). 26% of adults (13m+) took out a subscription accidentally | Citizens Advice press release (8 Mar 2024; n=3,000) https://www.citizensadvice.org.uk/about-us/media-centre/press-releases/consumers-spend-688-million-on-unused-subscriptions-in-the-last-year/ |
| Pay for at least one service rarely or never used | **34%**. 26% spend >£10/month on unused services. 34% kept paying because they forgot to cancel. 41% have "more subscriptions than they realistically need" | Uswitch survey of 1,000 adults, via Señal News (18 Aug 2026) https://senalnews.com/en/data/uk-streaming-apps-are-an-uncuttable-cost-even-with-low-usage |
| **Pay for duplicate subscriptions** | **37%**. 23% "pay twice for streaming services such as Netflix, NOW TV and Disney+" | Nationwide via Verge Magazine (8 Jan 2026), link above **[primary UNVERIFIED; sample size not disclosed]** |
| ...but the duplication is often deliberate | 32% *prefer* their own personal account, 13% would pay more to avoid someone else's login, 10% want personalised recommendations. Only 32% call paying twice wasteful | Same article |
| Rarely use a service they pay for | 1 in 5. About 22% of subscription spend goes on services used infrequently or not at all | Aqua (31 Oct 2025), link above |
| Don't know how many subscriptions they have | ~1 in 5 UK adults | Monzo (31 Mar 2026), link above |
| Reviewed subscriptions to pay only for what they use | 28% | Barclays (Mar 2025), link above |
| Streaming churn behaviour | 34% cancelled or plan to cancel in 2025. **40% deliberately subscribe–watch–cancel**. 41% resubscribed to a cancelled service. **17% get streaming via connectivity bundles** and "don't make platform-specific decisions" | EY Decoding the Digital Home (21 Jan 2026; n=2,000) https://www.ey.com/en_uk/newsroom/2026/01/uk-households-demand-better-value-streaming |
| Streaming is the last thing to be cut | Only 25% would cut streaming vs 47% who would cut takeaways. 66% would not cut streaming | Uswitch/Opinium, n=3,000, fieldwork 6–9 Jul 2026 (29 Jul 2026) https://www.uswitch.com/media-centre/2026/07/the-new-essentials-as-three-fifths-of-households-see-bills-rise-streaming-music-and-gym-are-the-last-to-be-cut/ |

### 1c. The bundling trend (the supply side of "paying twice")

- **25% of paid video subscriptions in 2026 were bought through a third party** (telco, pay-TV, bank and so on), not from the platform directly. The figure was 20% in 2025. Deloitte DCT 2026 (6 Jul 2026), link above.
- Ofcom names bundled offerings as one of the two growth drivers for SVOD revenue (ISPreview, 29 Jul 2026, link above).
- Vodafone's "Add to Plan" / Subscription+ now lets broadband customers bill YouTube Premium, DAZN, Disney+, Prime, Game Pass and others through Vodafone (Vodafone newscentre, 19 Nov 2025) https://www.vodafone.co.uk/newscentre/news/add-to-plan-streamline-subscriptions-entertainment-broadband/
- Monzo now has **1.6m+ paying plan subscribers**, up 49% (UKTN, 19 May 2026) https://www.uktech.news/fintech/monzo-reports-strong-profitable-growth-with-1-7bn-revenue-for-fy2026-20260519. Its Perks plan (£9/month) bundles a Railcard, Uber One, a monthly Vue ticket, a weekly Greggs treat and YouTube Premium Lite (Monzo help, accessed 8 Dec 2026) https://monzo.com/help/monzo-perks/monzo-perks-what

### 1d. Regulation: DMCC Act 2024 subscription-contract regime

- **Commencement: January 2027**, brought forward from spring 2027. GOV.UK (9 Aug 2026) says the rules "take effect in January 2027". DWF (22 Oct 2026) notes that **secondary legislation and detailed guidance were still awaited** as of late October 2026. https://dwfgroup.com/en/news-and-insights/insights/2026/10/dmcca-subscription-contracts-regime-preparing-for-the-new-restrictions. Lewis Silkin (15 Sep 2026) also says "confirmed to take effect in January 2027". https://www.lewissilkin.com/insights/2026/09/15/key-takeaways-the-subscription-shake-up-are-you-ready-for-january-2027-102o14n
- **What it requires:** pre-contract information, renewal reminders, a 14-day cooling-off period after a trial or renewal, and easy exit. Free trials that convert to paid are in scope (DWF).
- **Exemptions that matter for unbundle:** the regime exempts **certain financial services, utilities and Ofcom-regulated telecoms** (DWF, 22 Oct 2026). Bank accounts and phone plans, which are the "parent" plans unbundle starts from, are therefore largely outside it. Standalone streaming subscriptions and perks that convert into paid subscriptions (for example, Disney+ after an Uber One promo ends) are inside it.
- **CMA:** enforcement can fine up to 10% of global turnover. The CMA has opened 20 cases under its direct-enforcement powers, imposed more than £11.8m in fines, and "said subscription contracts will be a priority once the regime takes effect" (DWF, 22 Oct 2026). It opened a consumer-protection case into Microsoft's subscription renewals before the regime starts (Lewis Silkin, 4 Aug 2026) https://www.lewissilkin.com/insights/2026/08/04/jumping-the-queue-the-cma-gets-ahead-of-the-subscription-contracts-regime-102nfyz
- **What this means for unbundle:** the regulation creates a news hook in January 2027 ("new subscription rules: check what you're paying twice for"). It also partly *reduces* the problem over time: renewal reminders and easier cancellation make forgotten subscriptions easier to spot without a tool. Neither effect touches the "my bank or phone plan already includes it" gap, because the parent plans are exempt and no rule requires providers to tell you about overlaps.

### 1e. Data I looked for and could not get
- **Kantar / Worldpanel Entertainment on Demand 2026:** no 2026 release found. The latest I saw was Q3 2025 (20.3m GB households with paid SVOD), and only in a search summary **[UNVERIFIED]**.
- **Deloitte DCT 2026 full PDF:** not opened. Only the press release figures above are used.
- **Barclays 2026 monthly figures** (for example "+7.7% digital content & subscriptions, July 2026", "+12.8% May 2026") appeared only in search summaries **[UNVERIFIED]**.

---

## 2. Do people not know about bundled perks, or pay twice for them?

### What I could verify

1. **63% of mobile customers are unaware of the perks that come with their contract.** Uswitch/Opinium, n=2,000, fieldwork 9–13 Jun 2023 (page updated 11 Apr 2024) https://www.uswitch.com/media-centre/2024/04/top-mobile-perks/. This is the strongest direct "don't know" figure, but it is 3.5 years old and covers mobile only.
2. **Only about a third of Which? members whose bank account includes lifestyle perks use them more than a few times a year.** Which?, survey of 1,100+ members, Nov 2025 (published 22 Dec 2025) https://www.which.co.uk/news/article/are-you-getting-the-most-of-your-banking-perks-acd5z2N0jaQ8. The article lists Club Lloyds (Disney+ option), Monzo Perks (Railcard, Uber One, Vue), Monzo Max, and Barclays Blue Rewards (Apple TV+). This is evidence that perks are under-used. It is not direct evidence of paying twice. Which? members are also more engaged than the average consumer.
3. **Comparison sites already push the "check your existing deal for included extras" message.** Go.Compare (20 Jan 2026), Censuswide n=2,001 (Nov 2025): 65% pay for Netflix, 43% Prime, 34% Disney+. The release is titled "Brits reminded to check for unused perks in broadband and mobile deals" https://press.gocompare.com/news/brits-reminded-to-check-for-unused-perks-in-broadband-and-mobile-deals-for-january-pick-me-up. No figure is given for how many are unaware.
4. **Nationwide: 23% pay twice for streaming services** (Verge Magazine, 8 Jan 2026). This is the only "paying twice" statistic I found, and it is about duplication *within households* (partners or housemates each paying), not perk overlap. Much of it is deliberate (see 1b).
5. **A Monzo Community post shows the exact overlap unbundle targets.** User chrisjbrogan (3 Jul 2026): "Annoyingly, I paid for annual subscription [Uber One] last July - soon after Monzo Max offered it as part of the package." The queued perk then never started. Thread: "Introducing new perks on Monzo Perks and Max" (started 29 Oct 2024, 15+ pages; opening post 33 likes) https://community.monzo.com/t/introducing-new-perks-on-monzo-perks-and-max-uber-one-just-added/170606?page=15. A single anecdote.
6. **Providers already handle some overlaps themselves, which works against the size of the "paying twice" problem:**
   - Monzo: if you already have Uber One, the Monzo-provided membership "will automatically start once your current membership expires" (Monzo help, accessed 8 Dec 2026) https://monzo.com/help/monzo-perks/uber-one
   - Uber One's Disney+ offer is only for **new or returning Disney+ subscribers with no active subscription**. It is a time-boxed promo (15 May 2025 – 1 Jun 2026) that auto-renews into **paid** Disney+ (£9.99 or £5.99/month) unless cancelled (Uber T&Cs, accessed 8 Dec 2026) https://www.uber.com/en-GB/blog/terms-and-conditions-for-disney-uberone-member-days-2025. You cannot double-pay through this route, but it creates the *opposite* trap: a free perk that silently turns paid.
   - Club Lloyds Disney+: a guide says you must cancel an existing subscription and let it lapse before activating the perk (householdmoneysaving.com, 29 Mar 2026) https://www.householdmoneysaving.com/?p=26505
7. **Perks are hard to keep track of even for engaged users.** In BT's TNT Sports removal, "some never used the add-on" and "some BT agents initially denied the notice was real" (ISPreview, 6 Oct 2026) https://www.ispreview.co.uk/?p=48311

### What I could not verify
- **Reddit (r/UKPersonalFinance, r/unitedkingdom, r/monzo, r/CasualUK):** reddit.com is unreachable from this environment, and the search engine returned no Reddit URLs for any of 6 targeted queries. **I have no verified Reddit titles or upvote counts.** Someone should search Reddit by hand before launch, for example "Uber One Disney", "paying twice Netflix Sky" and "Club Lloyds Disney already subscribed".
- **Sky Community help forum [BLOCKED]:** search results listed at least 15 threads with titles such as "Paying twice for Netflix for over 3 years", "Am I paying twice for Netflix?", "Why pay twice for Netflix", "Netflix in SKY Essentials and existing Netflix account – Am I paying twice?", "Disney+ Duplicate Subscription", and "Disney+ premium subscription taken twice" (helpforum.sky.com). Every page returned 403, so I cannot confirm content, dates or engagement. The titles alone show that the "paying twice via Sky" confusion recurs. Some of these threads are probably billing errors or upgrade charges rather than perk overlap.
- **MoneySavingExpert forums [BLOCKED]:** a "Club Lloyds Disney+ new lifestyle benefit" thread exists with at least 15 pages, and there is an "MSE Forum Poll: how many streaming services does your household pay for". Neither could be opened.
- **HotUKDeals:** the Uber One + Disney+ deal pages loaded, but showed no temperature or comment counts (https://www.hotukdeals.com/deals/free-year-of-disney-for-uber-one-annual-members-new-signups-4828099, https://www.hotukdeals.com/deals/6m-or-12m-free-disney-plus-for-uber-one-subscribers-4655093). There are several such deal posts, which suggests a recurring deal-seeker audience.

### Editorial coverage (proxy for consumer interest)
- MSE keeps per-service deal pages. Its Disney+ page (Dec 2026) lists 9 routes, including Club Lloyds (12 months free, "normally £83.88"), the O2 Disney+ extra, Tesco Clubcard, Amex and Blue Light Card https://www.moneysavingexpert.com/deals/disney-plus/. MSE's packaged-account guide has **no calculator**; its method is "multiply the monthly fee by 12" by hand https://www.moneysavingexpert.com/banking/best-packaged-bank-accounts
- Uswitch's "Which network offers the best perks" (updated 22 Sep 2025) is a **static** list per network: EE Apple Music and Netflix add-ons, O2 Extras with Disney+/Prime/Audible, Vodafone 24 months of Prime or YouTube Premium, Three Paramount+ https://uswitch.com/mobiles/guides/which-network-offers-the-best-perks/
- What Hi-Fi has a "How to get streaming services for free... bundled extras" guide listing Vodafone, Lloyds, Barclays, Apple and EE routes https://www.whathifi.com/streaming-entertainment/music-streaming/how-to-get-streaming-services-for-free-from-the-most-generous-trials-to-bundled-extras (no date visible).
- householdmoneysaving.com, "How to Get Disney Plus for Free in the UK (2026 Guide)" (29 Mar 2026), lists 8 routes (link above).

Overall: the "you might already get it free" message is well established in UK money journalism. It exists only as **static articles, one service at a time** ("how to get Disney+ free"). Nothing starts from the plans *you* hold.

---

## 3. Search-demand signals

**Keyword volumes: not available.** I had no access to Google Keyword Planner, Semrush or Ahrefs, and Google Trends could not be fetched. Public Semrush snippets for brand terms looked implausible and were not used.

**Proxy: Google autocomplete (UK locale, hl=en-GB&gl=uk), fetched 8 Dec 2026** from `suggestqueries.google.com`. Autocomplete ranks completions by query frequency, but it is **not volume**, and the UK locale still mixed in US carriers (Spectrum, Xfinity, Verizon):

| Prefix typed | UK-relevant completions returned |
|---|---|
| "free disney plus with" | **uber one** (1st), **sky** (2nd), **o2** (6th), credit card |
| "is netflix included with" | **sky** (1st), **virgin media**, virgin, **sky signature**, amazon prime |
| "does sky include" | disney plus, netflix, hbo max, paramount plus, apple tv, now tv, hayu, amazon prime (all 10 are streaming services) |
| "does uber one include" | uber eats, **disney plus** (2nd), rides, family members... |
| "subscriptions included with" | **sky**, amazon prime, **revolut**, **revolut premium**, **revolut metal**, prime |
| "am i paying twice for" | **netflix** (1st), hulu, **tnt sports**, amazon prime, **disney plus**, **spotify**, **now tv**, apple |
| "which bank accounts come with" | travel insurance, **a railcard**, breakdown cover |
| "which phone plans include" | netflix, hbo max |

What these signals show:
- The queries people type are **provider-first** ("does Sky include...", "subscriptions included with Revolut Metal"). That matches unbundle's "tap the plans you pay for" model, and points to an SEO strategy of one indexable page per parent plan.
- "Am I paying twice for Netflix / Disney+ / Spotify / NOW TV / TNT Sports" is a real query pattern, in the exact language of unbundle's value proposition.
- No volumes, so I cannot say whether this is thousands or hundreds of thousands of searches a month. These are likely to be long-tail queries, each answered today by the provider's own help page or a static article.

**Other proxies:** MSE, Uswitch, Which?, What Hi-Fi, Go.Compare and niche blogs all publish "get X free via Y" content (section 2). Publishers would not keep maintaining that content without search traffic.

---

## 4. Competitors and adjacent tools (UK)

| Tool | What it does | "You already get this free through X"? | Price | Bank linking? | Source (date) |
|---|---|---|---|---|---|
| **Emma** | Budgeting app; detects recurring payments via open banking | No | Free basic; Plus £41.99/yr; Pro £83.99/yr (Ultimate £124.99/yr per Emma's help centre) | Yes | Which? (22 Aug 2026) https://www.which.co.uk/news/article/how-apps-can-help-you-spot-subscriptions-a0ag58e0gyOY |
| **Snoop** | Still live (owned by Vanquis Banking Group since 2023). Open-banking money app: "Stop subscriptions you don't use", "Spot unexpected price hikes", bill-switching referrals | No | Free; Snoop Plus £5.99/mo or £47.99/yr | Yes | snoop.app (accessed 8 Dec 2026) https://snoop.app/. Acquisition: Finextra https://www.finextra.com/newsarticle/42715/vanquis-banking-group-acquires-money-saving-app-snoop (not opened; date from search: 2023). Active-user figures (328k end-2025, 335k Jun 2026) **[UNVERIFIED: yespress.io blocked]** |
| **Moneyhub** | Open-banking money management and planning | Not established | Paid subscription (amount not verified) | Yes | **[UNVERIFIED]**: review pages 404'd |
| **Bobby** | iOS-only manual subscription list with reminders | No | Free up to 5 subscriptions; one-off in-app purchase to unlock | **No** (manual) | SubDupes comparison (9 Jun 2026) https://subdupes.com/blog/best-subscription-trackers-2026; WhistleOut review (search summary only) |
| **Little Birdie** | Manual tracking free; open banking on Plus | No | Plus £2.99/mo or £24/yr | Optional | Which? (22 Aug 2026), link above |
| **Rocket Money (Truebill)** | US bill/subscription manager | No | n/a | Yes | **Not available in the UK.** No UK launch found. A rival's page states "there's no UK version" (Orbit Money, 18 Feb 2026) https://orbitmoney.io/compare/rocket-money-uk |
| **Orbit Money** | UK/AU subscription tracker (email scan, manual, planned open banking) | No mention | Free; premium planned | No (initially) | orbitmoney.io (18 Feb 2026). The page contradicts itself on whether the product is live |
| **SubDupes** | Builds a subscription list from receipts; **flags duplicate and overlapping subscriptions** | No mention of perks or bundles | $99 one-off after a 14-day trial | No | https://subdupes.com/blog/best-subscription-trackers-2026 (9 Jun 2026) |
| **Find My Subscription** | Upload a bank-statement PDF/CSV, parsed in the browser | Offers "cheaper ways to keep the ones you want"; perks not mentioned | Free preview; £4.99 one-off report | No | https://findmysubscription.com/ (no date) |
| **Monzo** | Scheduled payments/Trends list subscriptions (paid plan) | No, though Monzo shows its *own* perks | Paid plan | Is the bank | Monzo blog (31 Mar 2026); Which? (22 Aug 2026) |
| **Revolut** | Recurring payments under Payments > calendar | No | — | Is the bank | Which? (22 Aug 2026) |
| **Starling** | Identifies recurring payments and **can stop them in-app** | No | — | Is the bank | Which? (22 Aug 2026) |
| **NatWest / Santander** | Identify subscriptions and link to the provider to cancel | No | — | Is the bank | Which? (22 Aug 2026) |
| **Vodafone Subscription+** | Bill third-party subscriptions through Vodafone and pause/cancel in-app | Shows only Vodafone's own bundle | Per-service | n/a | Vodafone (19 Nov 2025), link above |
| **MSE deal pages / packaged-accounts guide** | Static per-service "how to get X cheaper/free" lists; packaged-account table | Partially, but one service at a time and no personalisation | Free | No | MSE (Dec 2026), links in section 2 |
| **Which? best packaged accounts** | Table of 15 packaged accounts, fees and insurance-led benefits | No (insurance focus) | Free headline, member content | No | Which? (23 Nov 2026) https://www.which.co.uk/reviews/bank-accounts/article/best-packaged-bank-accounts-a40ir8R79BKi |
| **Uswitch network-perks guide** | Static list of perks per mobile network | Partially (one sector) | Free | No | Uswitch (22 Sep 2025) |

**Does anything already do what unbundle does?** I found **nothing that maps bundled subscriptions across banks, phone networks, TV and memberships, and then cross-checks them against what you pay directly.** An extended web search for a "perks checker" or "already included" tool returned only subscription finders and bill checkers. Its own summary: "None of the results cover bundled perks such as streaming or app subscriptions included with a bank account, credit card or mobile contract." SubDupes' "overlapping subscriptions" feature and Find My Subscription's "cheaper ways to keep" are the closest. Both start from *charges*, not *entitlements*.

**Caveats:**
1. The gap may exist because the problem is small or the data is too costly to maintain (sections 5 and 6), not because nobody thought of it.
2. Incumbents could add the feature cheaply. Banks already know which perks they give you, and Emma/Snoop already see your Netflix debit. Either could flag "your Monzo Perks includes Uber One and you also pay Uber £4.99" with little effort.

---

## 5. The open-source angle: do community-maintained datasets sustain contributors?

Comparable projects (opened 8 Dec 2026):

| Project | What it is | Signals | Source |
|---|---|---|---|
| **2factorauth/twofactorauth** (2fa.directory) | Community-curated list of which sites support 2FA. The closest structural analogue: entity → feature list, maintained by PRs | 3.5k stars, 1.8k forks, 8,056 commits, still active (40 open issues, 11 PRs) | https://github.com/2factorauth/twofactorauth |
| **jdm-contrib/jdm** (JustDeleteMe) | Directory of account-deletion links | 1.4k stars, 499 forks, 4,232 commits. **A "detached fork... maintained to keep the project alive after the original was abandoned."** Shows both the risk (founder walks away) and the resilience (the community forks it) | https://github.com/jdm-contrib/jdm |
| **Open Prices** (Open Food Facts) | Crowdsourced product-price database | 50,000 prices from **650 contributors** (29 Nov 2024). Passed **200,000 prices** (19 Feb 2026). Growth accelerated after gamified "challenges" and photo-plus-AI extraction | https://blog.openfoodfacts.org/en/news/50k-prices-on-open-prices ; https://blog.openfoodfacts.org/en/news/open-prices-200000-prices-and-beyond. GitHub: 116 stars https://github.com/openfoodfacts/open-prices |

Lessons:
- Curated "entity → attribute" lists can sustain thousands of commits when **each contribution is small, verifiable against a public source, and useful to the contributor**. 2FA support and deletion links both meet that test. Plan perks do too: each one is on the provider's public page.
- Open Prices only grew with an institutional backer (Open Food Facts), challenges, and tooling that lowered the effort of contributing. Contributor counts in the hundreds to low thousands are typical even then.
- **The main difference, and the main risk:** 2FA support and deletion URLs change slowly. Plan perks change **monthly**: Monzo added and removed perks and raised prices in Aug–Oct 2026, BT dropped TNT Sports in Oct 2026, and Uber One's Disney+ promo has fixed end dates (section 6). Data that goes stale quickly needs either many active contributors or automated freshness checks (a "last verified" date on every perk plus scraping or diffing of provider perk pages). With neither, the data rots within a few months, and stale "you get X free" claims are worse than none.
- Open-source code adds credibility for a privacy-first, no-bank-link tool. The *dataset*, not the code, is what needs community investment.

---

## 6. Risks to demand

1. **Perks change constantly.** Evidence from the last four months alone:
   - Monzo Perks went from £7 to £9 and Max from £17 to £19 (new customers from 13 Aug 2026, existing from 14 Oct 2026), with YouTube Premium Lite added and an earlier Pizza Express perk apparently gone. https://monzo.com/help/monzo-perks/monzo-plan-price-change
   - BT ended free TNT Sports for legacy broadband customers on 16 Oct 2026 (ISPreview, 6 Oct 2026).
   - The Three Paramount+ bundle add-on rose from £7.99 to £9.99 on 27 Aug 2026, and removing it caused billing confusion (ISPreview, 10–11 Aug 2026) https://www.ispreview.co.uk/?p=47641
   - Uber One's Disney+ is a dated promo (15 May 2025 – 1 Jun 2026) with eligibility rules. The search summary suggests a follow-on promo running 1 Jun 2026 – 25 May 2027 **[UNVERIFIED]**.
   
   → The data model needs `valid_from`, `valid_to`, `last_verified`, `eligibility` (new vs existing, annual vs monthly, pay-in conditions) and `tier` (for example "Standard with Ads", not just "Disney+").
2. **Small savings per user.** A typical overlap is one service at £5–£9/month: Disney+ Standard with Ads £5.99 (Which?, 22 Dec 2025), Netflix Standard with Ads £5.99 (Uswitch via Señal, 18 Aug 2026), Uber One £4.99/mo or £49.99/yr (Which?), YouTube Premium Lite £7.99 (Monzo), Apple TV+ £8.99 (Which?). GOV.UK puts the average saving from cancelling an unwanted subscription at £14/month. A realistic hit is therefore **£60–£170/year, for the minority who have an overlap at all**. Enough for a "huh, nice" share moment; probably not enough for a habit.
3. **Many users will find no overlap.** Only 34% have even one rarely-used service (Uswitch). Bundled access is 17–25% of video subscriptions (EY, Deloitte). Perk users are a minority: Monzo's 1.6m paid subscribers against 10.4m MAU (UKTN), and only a third of Which? perk-holders use their perks regularly. The "aha" moment will be rare per visit. The product also needs to work as a "here's what you already get" explainer with no paying-twice hit, or most sessions end empty.
4. **Duplication is often deliberate.** People keep personal accounts for profiles and recommendations (Nationwide via Verge, 8 Jan 2026). Perk tiers are often lower than what people pay for (ads, HD caps, no family member on Monzo's Uber One per the community thread https://community.monzo.com/t/uber-one-perk/191897). "Paying twice" is sometimes "paying for a better tier", and the UI must say so honestly.
5. **Providers already handle some overlaps.** Monzo queues Uber One behind an existing membership. Sky offers to take over billing of an existing Netflix account (Sky Community, per search summaries **[BLOCKED]**). Uber's Disney+ promo excludes active subscribers. In these cases the user is not literally double-charged, or is only double-charged until the next renewal.
6. **Manual entry and no bank link.** Privacy is a real selling point (open-banking apps require linking). The cost is that users must know which plans they hold, and the "you also pay for X directly" step depends on honest self-report. People who don't know what they pay for (1 in 5 per Monzo) are the least likely to enter it accurately.
7. **Low repeat use.** This is a one-shot audit. Repeat triggers exist (price-rise letters, perk changes, the January 2027 DMCC news cycle, new phone contract or account switch), but without sign-up there is no way to notify users. An optional calendar-file (.ics) reminder or RSS feed per plan would keep the no-account promise.
8. **Trade marks.** Naming providers to say "Sky includes Netflix" is referential use. Trade Marks Act 1994 s.11(2)(c) protects using a mark "for the purpose of identifying or referring to goods or services as those of the proprietor", *provided* it is "in accordance with honest practices" https://www.legislation.gov.uk/ukpga/1994/26/section/11. The risk is **logos and styling**: in *O2 v Hutchinson 3G*, gratuitous use of O2's bubbles device was held arguably infringing where the word marks were fine (CMS, Mar 2006) https://cms.law/en/gbr/legal-updates/use-of-trade-marks-by-a-competitor. Use word marks in plain text, avoid logos and brand colours, add a non-affiliation disclaimer, and make sure claims are accurate and dated. A stale claim ("O2 includes Disney+") could be misleading and is the larger legal risk. *(Not legal advice.)*
9. **Incumbents can copy it.** Banks and aggregators hold better data, and a single Emma or Monzo feature would cover their users automatically.
10. **Regulation reduces the problem over time.** From January 2027, renewal reminders and easier exit reduce *forgotten* subscriptions. They do not address perk overlap, because parent bank and telecom plans are exempt (DWF).

---

## Verdict

**Is there real demand?** There is **a real but narrow, low-intensity need**. Evidence for an *underlying problem* is strong. Evidence that people *want a tool for it* is weak and indirect.

**What the evidence shows:**
- Subscription load is high and rising: 2.86 video subscriptions per household, 52% of homes with 2+ SVODs, £378 per person per year on digital subscriptions in 2025.
- Bundled supply is growing fast: 25% of video subscriptions come through third parties, up from 20%, and Ofcom names bundles as a growth driver.
- Awareness of perks is poor (63% unaware of mobile perks, 2023) and use of perks is low (about a third of perk-holding Which? members use them more than a few times a year).
- People already search in exactly the provider-first, "am I paying twice" form unbundle answers: "does Sky include...", "subscriptions included with Revolut Metal", "am I paying twice for Netflix".
- Existing UK tools all start from your *charges* (and mostly need bank linking). Content sites start from *one service*. **Nobody starts from the plans you hold.** The niche appears genuinely unoccupied.

**What it does not show:**
- How many people are literally paying twice because of a perk overlap (as opposed to household duplication, which is often deliberate). The only "paying twice" statistic (23%, Nationwide) measures something else.
- Search volumes.
- Willingness to use or share such a tool.
- Verified Reddit or MSE-forum engagement (inaccessible here).

**How strong:** low-to-moderate. The likely profile is a **one-time "check" tool with occasional viral moments**, not a retained product. Per-user savings are typically £60–£170/year and only a minority will have an overlap. Most of the value is in the dataset, and the dataset goes stale fast.

**For whom (best fit):**
1. Holders of perk-heavy plans: Monzo Perks/Max (1.6m+ paid subscribers across Monzo plans), Club Lloyds, Revolut Premium/Metal/Ultra, Sky TV, EE/O2/Vodafone/Three bundled tariffs, annual Uber One, Amazon Prime.
2. Households "stacking" 3+ streaming services, the 52% with 2+ SVODs.
3. Deal-seekers in the MSE/HotUKDeals audience who already read "how to get X free" articles.

**Recommendations:**
1. **Position it as "what you already get" first and "paying twice" second.** Most visits will find no overlap. Lead with "your plans include £X/month of subscriptions. Here's how to claim them", and treat double-payment hits as the shareable highlight. Be honest when an overlap is a different tier ("your Lloyds Disney+ has ads; you pay for Premium").
2. **Seed the perks with the highest search evidence and churn risk first:**
   - Sky (Netflix, Disney+, HBO Max, Paramount+, NOW, Apple TV, hayu all appear in autocomplete)
   - Uber One → Disney+ (top completion for "free disney plus with")
   - Monzo Perks/Max (Uber One, Railcard, YouTube Premium Lite, Vue)
   - Club Lloyds (Disney+)
   - Revolut Premium/Metal/Ultra ("subscriptions included with revolut metal")
   - O2 Extras, EE add-ons, Vodafone Prime/YouTube Premium, Three Paramount+
   - Barclays Blue Rewards (Apple TV+)
   - Amazon Prime (Prime Video)
   
   Store tier, eligibility, valid dates and `last_verified` for every perk, and show the verification date in the UI.
3. **Distribution: one SEO landing page per parent plan, plus a share card.** Match real queries ("Does Sky include Disney Plus?", "What subscriptions come with Revolut Metal?", "Am I paying twice for Netflix?"). Make the result card shareable ("My plans already include £23/month of subscriptions"). Pitch money journalists (MSE weekly email, Which?, Uswitch/Go.Compare-style press) around the **January 2027 DMCC start** and the January "subscription spring clean" season. Post a thread on Monzo Community and r/UKPersonalFinance, but **check Reddit by hand first**, which this research could not.
4. **Make freshness a community feature, not an afterthought.** Copy 2fa.directory: one file per provider, one-line PRs with a source URL, and CI that fails when a source link 404s or `last_verified` is older than about 60 days. Add a "this is wrong" button that opens a pre-filled issue. Consider automated diffing of provider perk pages. Without this, stale claims become a trust and legal problem within a quarter.
5. **Validate cheaply before building more:**
   - Run a fake-door landing page with three provider pages (Sky, Monzo Perks, Uber One) and measure organic clicks.
   - Run a Google Ads test on "am I paying twice for Netflix"-style terms to get real volume and CTR.
   - Post a single "do you know what your bank or phone plan includes?" poll on r/UKPersonalFinance or MSE.
   
   Kill threshold: if under ~2% of sessions find a "paying twice" hit *and* share rates are low, pivot toward perk-expiry reminders (the free → paid auto-renew trap shown by Uber One's Disney+ terms), which fits the regulatory moment better.

---
*Method: 60+ web searches and page fetches, 8 Dec 2026. Blocked: reddit.com, forums.moneysavingexpert.com, helpforum.sky.com, advanced-television.com, yespress.io, revolut.com (403). Not obtained: keyword volumes, Google Trends, Kantar 2026, full Deloitte PDF.*
