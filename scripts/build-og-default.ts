/**
 * Draw public/og-default.png, the card shown when unbundle is shared without
 * a selection, in the landing page's style. The Worker also uses it as the
 * template for share-link cards: it clears the left column (TEXT_BOX in
 * scripts/build-og-assets.ts) and writes each share's words there, so keep
 * the wordmark above it and the picture to its right.
 *
 *   npx tsx scripts/build-og-default.ts && npx tsx scripts/build-og-assets.ts
 *
 * Flat colours and hairline borders only: the Worker keeps 192 colours.
 */
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const root = new URL("../", import.meta.url);
const figtree = readFileSync(
  new URL("node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2", root),
).toString("base64");

const tick = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>`;

const html = `<!doctype html><html><head><style>
@font-face { font-family: Figtree; src: url(data:font/woff2;base64,${figtree}) format("woff2"); font-weight: 300 900; }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; background: #f3f1fb; color: #191c33; font-family: Figtree; position: relative; overflow: hidden; }
.mark { position: absolute; left: 72px; top: 58px; font-weight: 850; font-size: 40px; letter-spacing: -0.03em; }
.left { position: absolute; left: 72px; top: 160px; width: 600px; }
h1 { font-weight: 850; font-size: 72px; line-height: 1; letter-spacing: -0.045em; }
p.sub { margin-top: 28px; font-size: 30px; line-height: 1.35; color: #5a5f78; font-weight: 500; }
.card { position: absolute; left: 736px; top: 96px; width: 404px; padding: 28px; border-radius: 32px; background: #fff; border: 1.5px solid #e4e1ef; }
.eyebrow { font-size: 17px; font-weight: 700; color: #5a5f78; margin-bottom: 14px; }
.row { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 26px; }
.chip, .pill { display: inline-flex; align-items: center; gap: 7px; height: 44px; padding: 0 16px; border-radius: 999px; font-size: 19px; font-weight: 700; white-space: nowrap; }
.chip { border: 1.5px solid #191c33; }
.tv { background: #ffe9a8; } .bank { background: #bfeedd; } .own { background: #cfe6ff; }
.pill { background: #f8f7fd; border: 1.5px solid #e4e1ef; }
.pill.twice { background: #fff; border: 2px solid #c2410c; color: #c2410c; }
.row:last-child { margin-bottom: 0; }
</style></head><body>
<div class="mark">unbundle</div>
<div class="left">
  <h1>Are you paying for something twice?</h1>
  <p class="sub">Tap the plans you pay for. See what they already include.</p>
</div>
<div class="card">
  <p class="eyebrow">I pay for</p>
  <div class="row">
    <span class="chip tv">${tick}TV package</span>
    <span class="chip bank">${tick}Bank account</span>
    <span class="chip own">${tick}Streaming</span>
  </div>
  <p class="eyebrow">Already included</p>
  <div class="row">
    <span class="pill twice">Streaming · you pay twice</span>
    <span class="pill">Railcard</span>
    <span class="pill">Cinema ticket</span>
    <span class="pill">Movies</span>
  </div>
</div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: new URL("public/og-default.png", root).pathname });
await browser.close();
console.log("wrote public/og-default.png");
