# Marketing images: design notes

Five 1080 × 1350 images (feed size for Instagram and LinkedIn), built in HTML
and exported with Playwright. `node marketing/render.mjs` rebuilds them.

## Skills applied

| Repository | Stars | Skill used | What it decided here |
| --- | --- | --- | --- |
| anthropics/skills | 205.8k | canvas-design, frontend-design | Philosophy first; one bold element per image; avoid templated tells (all-caps eyebrows, middle-dot meta lines, arrows on links); a second refining pass |
| nextlevelbuilder/ui-ux-pro-max-skill | 161k | banner-design | Exact platform size, safe margins, at most two typefaces, one call to action, contrast of at least 4.5:1 |
| Leonxlnx/taste-skill | 127k | taste-skill | Show the real product, not a drawing; plain copy; nothing invented |
| coreyhaines31/marketingskills | 65k | image, social | Real screenshots for product UI (models invent interfaces); one image size per platform; test at display size |
| ConardLi/garden-skills | 16k | web-design-engineer | Check every fact before designing around it |

## Philosophy: "Receipts"

Every image is a receipt. It shows one combination someone already pays
for and one figure that comes out of it. The figure carries the image: set
large in the overlap orange the app uses for anything paid twice. Everything
else stays quiet: the app's own ground, ink and type, generous margins, and
the real card from the app as evidence under the claim.

The cards are screenshots of the live app with that exact selection, not
mock-ups. Every figure comes from `reach()` over `data/catalogue.json`. Each
claim has a source on the provider's own domain, checked on 8 December 2026.
Where a plan lets you pick one extra, the image says so.

## Tokens

- Colour: ground `#edeff4`, ink `#191c33`, card `#ffffff`, lit `#2e4bff`,
  overlap text `#c2410c`, overlap `#e2531a`, muted `#5a5f78`. No provider
  colours or logos.
- Type: Unbounded for headlines and figures, Manrope for everything else.
- Layout: left-aligned, 88px side margins, the headline in the top third,
  evidence below, signature `unbundle.uk` bottom left.

## Sequence

1. Hero: Netflix three times (EE All Rounder, Sky Ultimate TV, yourself).
2. Inverted: two streamers already on Sky Ultimate TV, £179.76 a year.
3. Layered: Apple One through EE Full Works, £18.95 a month.
4. Lit blue: a bank account that is a membership (Monzo Max, eight extras).
5. Closer: a wall of real doubles, with the one call to action.
