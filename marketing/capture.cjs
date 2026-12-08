const { chromium } = require("playwright");
// Screenshots of the front page's answer panel for each selection: the real
// product, not a mock-up. Needs the app running: `npm run build` then
// `npx vite preview --port 5173`, or `npm run dev`. Set BASE to use another.
const path = require("node:path");
const out = path.join(__dirname, "shots");
const BASE = process.env.BASE ?? "http://localhost:5173";
const enc = (p) => Buffer.from(JSON.stringify({ v: 1, p: [...p].sort() })).toString("base64url");

const SHOTS = [
  ["1-netflix-three-times.png", ["ee-all-rounder", "sky-ultimate-tv", "netflix"]],
  ["2-sky-two-streamers.png", ["sky-ultimate-tv", "netflix", "disney-plus"]],
  ["3-apple-one-through-ee.png", ["ee-full-works", "apple-one"]],
  ["4-bank-account-membership.png", ["monzo-max", "uber-one"]],
];

(async () => {
  const browser = await chromium.launch();
  for (const [file, paid] of SHOTS) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 1400 }, deviceScaleFactor: 3, reducedMotion: "reduce" });
    // The front page reads its selection from the same place the app saves it.
    await ctx.addInitScript((v) => localStorage.setItem("unbundle:v1", v), enc(paid));
    const page = await ctx.newPage();
    await page.goto(BASE + "/");
    await page.waitForSelector(".lp-answer .lp-pill");
    // Only the answer: no link to the checker, and no empty space below it.
    await page.addStyleTag({ content: ".lp-answer{align-self:start}.lp-answer>a{display:none!important}.lp-answer .lp-from:last-of-type{margin-bottom:0}" });
    await page.evaluate(() => document.fonts.ready);
    await page.locator(".lp-answer").screenshot({ path: path.join(out, file) });
    await ctx.close();
  }
  await browser.close();
})();
