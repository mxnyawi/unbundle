// Photographs the real app for the shorts: every state a film shows, at 3x,
// into public/shorts/. The floating bar is captured on its own, so a film can
// scroll the page under it. Also writes where each tap lands.
// Reads the live site, so prices are today's; its anonymous count is blocked,
// so a capture never shows up as a visit. BASE overrides (a local dev server).
const { chromium } = require("playwright");
const path = require("node:path");
const fs = require("node:fs");
const BASE = process.env.BASE ?? "https://unbundle.uk";
const OUT = path.join(__dirname, "..", "public", "shorts");
const enc = (p) => Buffer.from(JSON.stringify({ v: 1, p: [...p].sort() })).toString("base64url");
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: "reduce" };
// Taps in film 1, in order.
const SEQ = ["sky-ultimate-tv", "monzo-max", "netflix", "disney-plus", "uber-one"];
const NAMES = ["Sky Ultimate TV", "Monzo Max", "Netflix", "Disney+", "Uber One"];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const open = async (url, paid) => {
    const ctx = await browser.newContext(PHONE);
    if (paid) await ctx.addInitScript((v) => localStorage.setItem("unbundle:v1", v), enc(paid));
    await ctx.route("**/api/**", (r) => (r.request().method() === "GET" ? r.continue() : r.abort()));
    const page = await ctx.newPage();
    await page.goto(BASE + url);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1500);
    return page;
  };
  const shot = (page, name, height) => page.screenshot({ path: path.join(OUT, name), fullPage: true, clip: { x: 0, y: 0, width: 390, height } });
  const rect = (loc) => loc.evaluate((e) => { const q = e.getBoundingClientRect(); return { x: q.x, y: q.y + scrollY, w: q.width, h: q.height }; });
  const map = {};

  await Promise.all([
    // Film 1: the picker, from nothing chosen to all five.
    ...[0, 1, 2, 3, 4, 5].map(async (n) => {
      const page = await open("/", SEQ.slice(0, Math.max(1, n)));
      // Nothing chosen yet: the list as it is after Clear, not the site's example.
      if (n === 0) {
        await page.getByRole("button", { name: "Clear" }).first().click();
        await page.waitForTimeout(1200);
      }
      if (n < 5) map[`tap${n}`] = await rect(page.locator(".lp-chip", { hasText: new RegExp(`^${NAMES[n].replace("+", "\\+")}$`) }).first());
      const peek = page.locator(".lp-peek");
      if (await peek.count()) {
        map[`bar${n}`] = await rect(peek);
        await peek.screenshot({ path: path.join(OUT, `bar-${n}.png`) });
      }
      await page.addStyleTag({ content: ".lp-peek{display:none!important}" });
      if (n === 5) map.answer = await rect(page.locator(".lp-answer"));
      await shot(page, `pick-${n}.png`, 1600);
    }),
    // Film 2: every plan, as the site lists them.
    (async () => {
      const page = await open("/plans");
      map.plansHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      await shot(page, "plans.png", Math.min(4200, map.plansHeight));
    })(),
    // Film 3: the plan's own page, before and after "I pay too" on Uber One.
    (async () => {
      const page = await open("/plans/monzo-perks");
      await shot(page, "perks-0.png", 1300);
      const btn = page.getByRole("button", { name: /I pay too/ }).first();
      map.payToo = await rect(btn);
      await btn.click();
      await page.waitForTimeout(1200);
      await page.evaluate(() => scrollTo(0, 0));
      await shot(page, "perks-1.png", 1300);
    })(),
  ]);
  fs.writeFileSync(path.join(OUT, "map.json"), JSON.stringify(map, null, 1));
  console.log(map);
  await browser.close();
})();
