const { chromium } = require("playwright");
// Screenshots of the real app with each selection. Needs `npx vite --port 5173`.
const path = require("node:path");
const out = path.join(__dirname, "shots");
const enc = (p) => Buffer.from(JSON.stringify({ v: 1, p: [...p].sort() })).toString("base64url");
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 1400 }, deviceScaleFactor: 3, reducedMotion: "reduce", isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const go = async (paid) => {
    await page.goto("http://localhost:5173/s/" + enc(paid));
    await page.waitForSelector(".m-card");
    await page.addStyleTag({ content: ".savings-bar,.toast{display:none!important}" });
    await page.waitForTimeout(600);
  };
  const plan = (name) => page.locator("article.m-card", { has: page.locator(".m-card-name", { hasText: new RegExp("^" + name.replace(/[+]/g, "\\+") + "$") }) }).first();
  const twice = (name) => page.locator("#paid-twice article.m-card", { has: page.locator(".m-card-name", { hasText: name }) }).first();

  await go(["ee-all-rounder", "sky-ultimate-tv", "netflix"]);
  await twice("Netflix").screenshot({ path: `${out}/1-netflix-twice.png` });

  await go(["sky-ultimate-tv", "netflix", "disney-plus"]);
  await twice("Netflix").screenshot({ path: `${out}/2-netflix-twice.png` });
  await twice("Disney+").screenshot({ path: `${out}/2-disney-twice.png` });

  await go(["ee-full-works", "apple-one"]);
  await plan("EE Full Works").screenshot({ path: `${out}/3-ee-card.png` });

  await go(["monzo-max", "uber-one"]);
  await plan("Monzo Max").screenshot({ path: `${out}/4-monzo-card.png` });
  await browser.close();
})();
