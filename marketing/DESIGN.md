# Marketing images: design notes

Five 1080 × 1350 images (feed size for Instagram and LinkedIn), built in HTML
and exported with Playwright. `node marketing/capture.cjs` photographs the
front page's answer for each selection (it needs the app running); then
`node marketing/render.cjs` rebuilds the images.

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
for and one figure that comes out of it, set in the overlap orange the app
uses for anything paid twice. Under the claim are the plans as the front
page draws them (pressed chips in their group's pastel), then the front
page's own answer for exactly those plans, as evidence.

The answers are screenshots of the live front page with that selection, not
mock-ups. Every figure comes from `reach()` over `data/catalogue.json`. Each
claim has a source on the provider's own domain, checked on 8 December 2026.
Where a plan lets you pick one extra, the image says so.

## Tokens

The front page's, so a post and the page it leads to look the same.

- Colour: lilac ground `#f3f1fb`, ink `#191c33`, card `#ffffff`, overlap
  text `#c2410c`, muted `#5a5f78` (`#3f4359` on pastel grounds). One pastel
  per kind of plan, also used as a ground: TV `#ffe9a8`, bank `#bfeedd`,
  phone `#d9d2ff`, on its own `#cfe6ff`. No provider colours or logos.
- Type: Figtree only. 850 for headlines and figures, 500 to 750 for the rest.
- Layout: left-aligned, 88px side margins, the headline at the top, the
  answer panel sized to the room left, signature `unbundle.uk` bottom left.

## Sequence

1. Hero, on lilac: Netflix three times (EE All Rounder, Sky Ultimate TV, on
   its own).
2. On the TV pastel: two streamers already on Sky Ultimate TV, £179.76 a year.
3. On the phone pastel: Apple One through EE Full Works, £18.95 a month.
4. On the bank pastel: a bank account that is a membership (Monzo Max, eight
   extras).
5. Closer, on ink: a wall of real doubles, with the one call to action.
