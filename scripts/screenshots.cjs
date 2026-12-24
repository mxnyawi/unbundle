// Retakes the screenshots in docs/ that the README shows. Needs the app
// running: `npm run build && npx vite preview --port 5173`, or `npm run dev`.
// Set BASE to use another address. Run: node scripts/screenshots.cjs
const path = require("node:path");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://localhost:5173";
const docs = path.join(__dirname, "..", "docs");
const enc = (p) => Buffer.from(JSON.stringify({ v: 1, p: [...p].sort() })).toString("base64url");
const DESKTOP = { viewport: { width: 1280, height: 890 }, deviceScaleFactor: 2.25 };
const PHONE = { viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

(async () => {
  const browser = await chromium.launch();
  // Reduced motion, so nothing is caught halfway through a transition.
  const open = async (device, paid, url) => {
    const ctx = await browser.newContext({ ...device, reducedMotion: "reduce" });
    if (paid) await ctx.addInitScript((v) => localStorage.setItem("unbundle:v1", v), enc(paid));
    const page = await ctx.newPage();
    await page.goto(BASE + url);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    return { ctx, page };
  };
  const save = (name) => ({ path: path.join(docs, name) });

  // The front page, with its example, on a laptop and a phone.
  {
    const { ctx, page } = await open({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, null, "/");
    await page.screenshot(save("screenshot-landing.png"));
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ ...PHONE, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }, null, "/");
    await page.screenshot(save("screenshot-landing-phone.png"));
    await ctx.close();
  }

  // A plan's own page, with Netflix paid for as well.
  {
    const { ctx, page } = await open({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 }, ["sky-ultimate-tv", "netflix"], "/plans/sky-ultimate-tv");
    await page.screenshot(save("screenshot-plan.png"));
    await ctx.close();
  }

  // The checker's graph: Disney+ and Uber One both paid twice.
  {
    const { ctx, page } = await open(DESKTOP, ["monzo-perks", "sky-ultimate-tv", "disney-plus", "uber-one"], "/check");
    await page.waitForSelector("#saving .saving-number");
    await page.screenshot(save("screenshot-desktop.png"));
    await ctx.close();
  }

  // The phone layout: the picker, what you pay for twice, and a perk's sheet.
  {
    const { ctx, page } = await open(PHONE, ["monzo-perks", "ee-all-rounder", "sky-ultimate-tv", "netflix"], "/check");
    await page.waitForSelector("#paid-twice article.m-card");
    await page.screenshot(save("screenshot-mobile-picker.png"));
    await page.evaluate(() => {
      document.querySelector("#paid-twice").scrollIntoView({ block: "start" });
      window.scrollBy(0, -300);
    });
    await page.waitForTimeout(300);
    await page.screenshot(save("screenshot-mobile-results.png"));
    await page.locator("#paid-twice .m-card-head").first().click();
    await page.getByRole("dialog").waitFor();
    await page.waitForTimeout(500);
    await page.screenshot(save("screenshot-mobile-sheet.png"));
    await ctx.close();
  }

  // The cheapest mix for four wishes, for someone already on EE All Rounder.
  {
    const { ctx, page } = await open(DESKTOP, ["ee-all-rounder"], "/mix");
    const sheet = page.getByRole("dialog");
    for (const wish of ["Netflix", "Disney+", "Apple Music", "Uber One"]) {
      await sheet.getByRole("button", { name: `Add ${wish}`, exact: true }).click();
    }
    const first = sheet.locator(".combo").first();
    await first.waitFor();
    await page.waitForTimeout(300);
    await first.screenshot(save("screenshot-cheapest-mix.png"));
    await ctx.close();
  }

  await browser.close();
})();
