# Landing page: review and restructure proposal

**Not taken forward (8 December 2026):** too technical for most visitors. See
`plans/design-directions/` for the simpler options.

8 December 2026. Nothing here is built into the app yet. The prototype was a
static page with real catalogue values; these images are from it.

- `current-desktop.png`: the page as it ships today.
- `proposal-desktop-first-screen.png`, `proposal-desktop-full.png`,
  `proposal-phone-full.png`: the proposal.
- `proposal-fig-monzo.png`: the hero figure after tapping Monzo Perks.

Moodboard: https://designtaste.wtf/?list=dt_w3jvyndg

## The five skills

The most-starred web and UI design skills created on GitHub this month, as of
8 December 2026. Repos that use "design" for games, CAD, PCBs or Roblox were
left out.

| Stars | Skill | What it adds | How it was used here |
| --- | --- | --- | --- |
| 241 | [ethanplusai/designtaste](https://github.com/ethanplusai/designtaste) | Every design value comes from a reference, not the agent's own taste. Has a reference gallery reachable by API (an MCP server), a style extractor, and a "make it theirs" step | Searched the gallery, picked an anchor, built the system from it, made the moodboard. Its extractor script was not run: third-party code, refused by the session's permission check. The anchor site also blocks automated browsers, so its values were read by eye from the gallery's full-page capture |
| 99 | [AnimaEcho/last-mile](https://github.com/AnimaEcho/last-mile) | Measure the rendered page first, then flow, states, hit areas, motion, type, corners | Measured the current page with an equivalent script of my own (their `audit.mjs` is third-party code) |
| 37 | [matheusmongarde/scroll-video](https://github.com/matheusmongarde/scroll-video) | A video pinned on screen that moves frame by frame as you scroll | Not a fit: unbundle has no footage, and the skill says to take the look from other design skills. Its one transferable idea is in "Later" below |
| 34 | [arjanchaudharyy/wellmade](https://github.com/arjanchaudharyy/wellmade) | `landing-pages` and `design-systems`: a page brief, sections only for real proof, an anti-template test | The brief, the section order, the review checklist |
| 32 | [WoYun520/continuity-craft](https://github.com/WoYun520/continuity-craft) | Motion continuity, plus "anti-demo" surface rules | Its anti-demo rule names our main problem. Its node-graph wire rule sets the figure curves |

## Review of the current page

Measured at 1440, 390 and 320 px wide.

| Finding | Evidence | Source |
| --- | --- | --- |
| No product on the first screen | The hero is a headline and a paragraph. The tools are two text cards; the pills between them are decoration | wellmade: "a hero with no product in it" |
| White cards floating on a grey page | `.land-card` is `#fff`, radius 22px, on a `#edeff4` page | continuity-craft: "Never float mid-size white boxes inside generic light-grey panels" |
| Template feature cards | Grey label, headline, two lines, a blue link, then empty space. Both cards are the same shape | wellmade: "three identical feature cards" |
| Always-moving background | An 8 s loop that never stops, beside text you are reading | wellmade design-systems: "Avoid … constant ambient motion" |
| Mixed shapes | Pills (99px), cards (22px), sharp SVG and a floating ×2 badge on one screen | wellmade: "Do not mix sharp, pill, and large-round" |
| No type scale | 14 size and weight pairs across 5 weights (400–800), sizes 11–68 px | wellmade: a named scale, two or three weights |
| One grey for everything | Subtitle, card text, labels and the fact row share `#5a5f78` | wellmade: hierarchy through a scale, not one muted colour |
| Second tool below the fold on phones | The mix card starts 761px down on a 844px screen | wellmade: the strongest proof goes directly under the hero |
| Stats row with no story | "20 UK providers · 123 perk links" in small grey text | wellmade: a section exists only for real proof |
| Paragraph footer | Disclaimer paragraphs, then 19px-tall links | wellmade footer rules; last-mile hit areas: 24px floor, 44px goal |
| Measured clean | Layout shift 0 / 0.006 / 0. No sideways scroll at 320px. Largest paint is the headline at 80 ms. Text contrast 5.5:1 | last-mile passes 2 and 3 |

## The proposal

### Brief (wellmade)

```
Product:   a free UK site that shows what your bank, phone and TV plans
           already include, and the cheapest way to get what you want
Visitor:   pays for a few plans; arrives from a shared link, a post or search
One claim: you are probably paying twice for something
One action: Check what I pay for (/check); the mix is the quiet second
Proof:     real plan contents, a real double with its cost, a real cheapest
           mix, the quoted source behind every line, the counts
```

### References (designtaste)

- **Anchor: Making Software** (makingsoftware.com). An illustrated manual: one
  blue, exploded technical diagrams with labelled callouts, a book serif,
  hairlines and dotted frames, square corners, contents pages with dot leaders.
  The curator's lesson is "use diagrams as the organizing visual language when
  the product's value is explanation". unbundle's product already is a
  diagram: plans broken open into what they contain.
- **Piece: the hero hierarchy of Beacon** (findyourbeacon.app). A big serif
  claim with one word in italic, one line, one button, and a privacy line
  under it.
- **Restraint: Things and Bear**. Quiet type, nothing that is not the product.

Taken from the anchor: the system and the figure language. Not taken: its
pixel logo, illustrations, copy or uppercase labels.

### System

| Role | Value | From |
| --- | --- | --- |
| Page | `#f9f9fb` | anchor's cool near-white |
| Ink and hairlines | `#16171d`, 1px | anchor |
| Muted | `#5f6170` (6.1:1) | anchor's grey metadata |
| Accent | `#2e4bff`, the current blue | ours; the anchor's blue is near enough to keep it |
| Paid twice | `#d9480f` on `#fff0e8` | ours, kept as the one meaning colour |
| Figures | dotted `#b9bfd6` frame, 16px grid `#eceef6`, rotated "FIG_001" captions | anchor |
| Text and headline | Newsreader, 400 and 500 plus italic (OFL) | free match for the anchor's book serif |
| Labels, numbers, buttons, wordmark | Departure Mono, 400 (OFL), sentence case | free match for the anchor's pixel lettering and monospace labels |
| Type scale | 12, 14, 16, 18, 22, 28, 40, display `clamp(44px, 5.6vw, 84px)` | wellmade scale |
| Spacing | 4, 8, 12, 16, 24, 32, 48, 64, 96; sections 96 desktop, 64 phone | wellmade |
| Shape | square corners everywhere; 1px borders; no shadows | anchor |

### Page, top to bottom

1. **Masthead.** The wordmark, "How it works", "Sources", "GitHub", and "Check my
   plans". A dotted rule under it.
2. **Hero.**
   - Left: "Stop paying *twice* for the same subscription.", one line, the
     button, "Or find the cheapest mix", and the privacy line.
   - Right: **FIG_001, the exploded plan.** Tap Sky Ultimate TV, Monzo Perks or
     EE All Rounder, and the plan breaks open into its real perks. Each perk is
     a labelled plate with its tier and price. EE's plates are dashed because
     you pick one.
   - Values come from `reach()`, so it is the product itself, not a picture of it.
3. **01, Some things arrive twice.** FIG_002: Sky Ultimate TV and a direct
   Netflix plan meet on "Netflix ×2", which costs £7.99 a month. Sky's own
   sentence is quoted under it.
4. **02, Two ways in.** A contents page.
   - **1. See what you get free:** counts on dot leaders and a real crop of
     the checker.
   - **2. Find the cheapest mix:** a real answer set out as a bill.
     Barclays Blue Rewards £5.00, which includes Apple TV, plus Apple Music
     £11.99, makes £16.99 a month. Apple One costs £18.95.
5. **03, Every line has a source.** A real quote ("Enjoy unlimited access to
   Apple TV worth £9.99 a month", barclays.co.uk, 8 December 2026) and the
   counts table.
6. **Action again.** "Start with what you *already* pay for." and the same two
   ways in.
7. **Footer.** "unbundle" across the full width, then one row: licence, GitHub,
   Data freshness, Report a wrong perk, not affiliated.

Every number on the page comes from the catalogue at build time or from the
engine at run time.

### Motion

The background loop goes. Instead, motion only answers a tap or explains a
change, which is the project rule without an exception:

- Tapping a plan in FIG_001 redraws the figure:
  - plates rise into place 8px apart, 40ms between each, 220ms
    `--ease-out`, and the whole set lands inside 500ms;
  - callout lines draw out from each plate, 200ms `--ease-out`.
- FIG_002 wires use horizontal control handles, `dx = max(80, |x1 - x0| × 0.55)`
  (continuity-craft 5.3). They are drawn once and do not loop.
- Press: buttons scale to 0.97, 160ms `--ease-out`.
- Nothing on the hero headline, so the largest paint stays instant.
- Reduced motion: every figure appears in its final state.

The CLAUDE.md exception for the landing background can then be removed.

### Decisions for you

1. **One system for the whole site.** The tools still use Unbounded, Manrope,
   pills and rounded cards. The crop in "Two ways in" shows the clash. My
   recommendation: phase 2 moves `/check`, `/mix` and `/status` to this
   system, so the masthead and type match on every page.
2. **Font weight.** Newsreader regular 58 KB, its italic 64 KB and Departure Mono
   22 KB, against 76 KB today. They load after the HTML and do not count toward
   the 150 KB script limit. I'd drop the italic file and set the emphasised
   words in the blue only: about 80 KB, close to today.
3. **Monospace labels.** wellmade warns that small uppercase monospace labels on
   every section read as generated. Here they stay sentence case and are kept
   to figures, numbers and buttons, as in the anchor.
4. **The claim.** "Stop paying twice for the same subscription." stays. An
   alternative is "You might already pay for it.".

## Plan

1. Build the landing page in this system: `src/Landing.tsx`, the figures as
   components fed by `reach()`, the masthead and footer shared. Remove the
   pulse loop and its CLAUDE.md exception.
2. Run `review-animations` on the tap motion; e2e for the hero figure tabs and
   both ways in; check 320, 390, 768, 1440.
3. Phase 2: carry the system into the checker, the mix and the status page.

### Later

From scroll-video: on wide screens, FIG_001 could pin while scrolling and walk
through three plans, with every value a pure function of one scroll number. That
is only worth doing after phase 1 ships and only if the static version reads
too quietly.
