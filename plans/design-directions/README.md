# Landing page: three simpler directions

8 December 2026. These replace the technical-diagram proposal in
`plans/landing-restructure/`, which was too complicated for most visitors.

All three are written for someone who pays for a few plans and has never
thought about what they include. Each shows real plans on the first screen,
and every name and price comes from the catalogue. They're static mock-ups:
nothing in the app has changed. Each has a full desktop page (`*-desktop.png`)
and a first phone screen (`*-phone.png`).

## A. Just try it

The tool is the landing page. A short question as the headline, then the
plans to tap, with the answer beside them: "10 things, and one you pay for
twice", plus £7.99 a month to save. Below it are a simple bar chart for the
cheapest mix, how it works in three lines, and the sources.

- **Feel:** a calculator page from a bank or money app. White, one green, Manrope.
- **Good at:** turning visitors into users. There's nothing to read before the
  first tap.
- **Risk:** the least memorable of the three. On a phone the answer starts
  below the plans.
- **Cost:** no new font. Manrope is already shipped. Unbounded could be dropped.

## B. Did you know

Recognition first. A big, warm headline, "You might already pay for it.", and
beside it plain sentences like "Got Sky Essential TV? Netflix is included."
with what Netflix costs on its own. Someone scanning finds a plan they own and
clicks.

- **Feel:** a money-saving tip in a good newspaper. Cream paper, a highlighter
  yellow, Fraunces headlines with Manrope text.
- **Good at:** trust and sharing. Each line works as a social post or an Open
  Graph image.
- **Risk:** the least visual. It relies on the visitor owning one of the plans
  shown, so the lines should rotate or match the shared link.
- **Cost:** one new font (Fraunces, about 40 KB).

## C. Wallet

Playful and visual. The visitor's plans are coloured cards with what they
include popping out above them: Netflix marked "you pay twice", and EE's
choices dashed because you pick one. Two big tiles lead to the two tools, then
the £7.99 double in huge type, and a large wordmark in the footer.

- **Feel:** a friendly consumer app. Pastel cards (no provider colours), round
  shapes, Figtree in heavy weights.
- **Good at:** explaining the idea in one glance, and it looks the most
  "designed".
- **Risk:** the most work to make tappable. It's the closest to the trends
  other apps follow, so it needs care not to look generic.
- **Cost:** one new font (Figtree, about 30 KB).

## Motion, whichever is chosen

The always-on background loop goes. Motion only answers a tap: chips and the
answer update in under 300ms (A), cards lift and their contents appear (C),
and nothing moves under reduced motion. That removes the landing exception in
CLAUDE.md.

## What I'd pick

**A as the base, with B's lines under it.** The first screen is the tool, and
the "Got Sky? Netflix is included." sentences become the proof section
instead of the bar chart. It's the most useful for an average visitor, uses
the font we already ship, and is the easiest to carry into `/check` and `/mix`.
