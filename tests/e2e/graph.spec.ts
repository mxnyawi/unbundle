import { expect, test, type Page } from "@playwright/test";

// Desktop draws the graph; phones show card trees (src/phone/PhoneView.tsx).
// These helpers do the same thing in either layout.
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const phone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 1200;
const plan = (page: Page, name: string) =>
  phone(page) ? page.getByRole("button", { name, exact: true }) : page.getByRole("button", { name: new RegExp(`^${esc(name)} `) });
const payToo = (page: Page, perk: string) =>
  phone(page)
    ? page.getByRole("button", { name: `I pay too for ${perk}` }).first()
    : page.getByRole("button", { name: new RegExp(`^${perk}, included`) });
const details = (page: Page, name: string) =>
  phone(page) ? page.locator(".m-row-text", { hasText: new RegExp(`^${esc(name)}`) }).first() : page.getByRole("button", { name: `Details for ${name}` });
const paidFor = (page: Page, name: string) =>
  phone(page)
    ? page.getByRole("button", { name, exact: true, pressed: true })
    : page.getByRole("button", { name: new RegExp(`^${name} .*, you pay for this`) });
const doubled = (page: Page, perk: string, times: number) =>
  phone(page)
    ? page.locator("#paid-twice .m-card-head", { hasText: perk }).filter({ hasText: `×${times}` })
    : page.getByRole("button", { name: new RegExp(`^${perk} ×${times}.*paid more than once`) });

// Both layouts are in the page; read the number people can see.
const saving = (page: Page) => page.locator(".saving-number .visually-hidden").filter({ visible: true });
const saved = (page: Page) => page.evaluate(() => localStorage.getItem("unbundle:v1"));
const chip = (page: Page, name: string) => page.locator(".lp-chip", { hasText: new RegExp(`^${esc(name)}$`) });

test.beforeEach(async ({ page }) => {
  await page.goto("/check");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("empty state asks what you pay for", async ({ page }) => {
  await expect(page.getByText("Tap what you pay for.", { exact: true })).toBeVisible();
  if (phone(page)) await expect(page.locator(".savings-bar")).toContainText("Tap what you pay for");
  else await expect(saving(page)).toHaveText("£0.00");
});

test("the example shows a full answer and is never saved as yours", async ({ page }) => {
  const before = await saved(page);
  await page.getByRole("button", { name: /an example$/ }).filter({ visible: true }).click();
  await expect(page.getByText("This is an example. Your first tap starts your own list.")).toBeVisible();
  await expect(doubled(page, "Netflix", 2)).toBeVisible();
  expect(await saved(page)).toBe(before);

  // The first tap starts a list with that plan alone.
  await plan(page, "Barclays Blue Rewards").click();
  await expect(page.getByText("This is an example.")).toBeHidden();
  await expect(page.getByText("1 selected")).toBeVisible();
  await expect(paidFor(page, "Barclays Blue Rewards")).toBeVisible();
  expect(await saved(page)).not.toBe(before);
});

test("saying a plan in the example is billed yearly keeps that plan", async ({ page }) => {
  await page.getByRole("button", { name: /an example$/ }).filter({ visible: true }).click();
  await details(page, "Uber One").click();
  await page.getByRole("dialog").getByRole("checkbox", { name: /yearly/i }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByText("1 selected")).toBeVisible();
  await expect(paidFor(page, "Uber One")).toBeVisible();
});

test("clear empties the list, and the same button brings it back", async ({ page }) => {
  await plan(page, "Sky Ultimate TV").click();
  await payToo(page, "Netflix").click();
  await expect(page.getByText("2 selected")).toBeVisible();
  const list = await saved(page);
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.getByText("Tap what you pay for.", { exact: true })).toBeVisible();
  // Focus stays on the button, so a keyboard user can undo at once.
  const undo = page.getByRole("button", { name: "Undo", exact: true });
  await expect(undo).toBeFocused();
  await undo.click();
  await expect(doubled(page, "Netflix", 2)).toBeVisible();
  expect(await saved(page)).toBe(list);
});

test("pointing at a plan, or reaching it by Tab, picks out what it includes", async ({ page }) => {
  test.skip(phone(page), "the card layout has no lines to trace");
  const graph = page.locator(".graph");
  const lit = page.locator(".edge-rest[data-traced='true']");
  await plan(page, "Sky Ultimate TV").hover();
  await expect(graph).toHaveAttribute("data-tracing", "true");
  const count = await lit.count();
  expect(count).toBeGreaterThan(1);
  expect(count).toBeLessThan(await page.locator(".edge-rest").count());
  // It is only a look: nothing is chosen, and moving away ends it.
  await expect(page.getByText("Tap what you pay for.", { exact: true })).toBeVisible();
  await page.mouse.move(2, 2);
  await expect(lit).toHaveCount(0);

  await page.getByRole("button", { name: "Details for Sky Essential TV" }).focus();
  await page.keyboard.press("Tab");
  await expect(plan(page, "Sky Ultimate TV")).toBeFocused();
  await expect(lit).toHaveCount(count);
});

test("the way to cancel is the first thing in a doubled perk's sheet", async ({ page }) => {
  await plan(page, "Sky Ultimate TV").click();
  await payToo(page, "Netflix").click();
  await details(page, "Netflix").click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("£95.88 a year")).toBeVisible();
  const cancel = sheet.getByRole("link", { name: "Show me how to cancel" });
  await expect(cancel).toBeInViewport({ ratio: 1 });
  await expect(cancel).toHaveAttribute("href", /^https:\/\/([a-z]+\.)?netflix\.com\//);
});

test("a TV plan plus paying Netflix directly is an overlap", async ({ page }) => {
  await plan(page, "Sky Ultimate TV").click();
  await payToo(page, "Netflix").click();
  await expect(doubled(page, "Netflix", 2)).toBeVisible();
  await expect(saving(page)).toHaveText("£7.99");
});

test("Uber One received through a bank does not unlock its Disney+ offer", async ({ page }) => {
  await plan(page, "Monzo Perks").click();
  await details(page, "Disney+").click();
  const sheet = page.getByRole("dialog");
  // The offer needs yearly Uber One paid to Uber, and Monzo's is neither.
  await expect(sheet.getByText(/Uber One annual plan only/).first()).toBeVisible();
  await expect(sheet.getByText("You don't have this yet.")).toBeVisible();
});

test("the perk sheet links to proof and closes with Escape", async ({ page }) => {
  await plan(page, "Sky Ultimate TV").click();
  await details(page, "Netflix").click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Netflix" })).toBeVisible();
  await expect(sheet.getByRole("link", { name: /^Proof/ }).first()).toHaveAttribute("href", /^https:\/\//);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});

test("search adds a plan that is not on the graph", async ({ page }) => {
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("combobox").fill("apple one fam");
  await page.keyboard.press("Enter");
  await expect(paidFor(page, "Apple One Family")).toBeVisible();
});

test("search stays above the keyboard and holds still while you type", async ({ page }) => {
  test.skip(!phone(page), "the on-screen keyboard is a phone problem");
  await page.getByRole("button", { name: "Search" }).click();
  const sheet = page.getByRole("dialog");
  const field = page.getByRole("combobox");
  const title = sheet.getByRole("heading", { name: "Add what you pay for" });
  await expect(field).toBeFocused();

  // Fake the keyboard as iOS Safari reports it: the visual viewport shrinks,
  // the page (layout viewport) does not.
  const KEYBOARD = 320;
  await page.evaluate((kb) => {
    const vv = window.visualViewport!;
    Object.defineProperty(vv, "height", { configurable: true, get: () => window.innerHeight - kb });
    Object.defineProperty(vv, "offsetTop", { configurable: true, get: () => 0 });
    vv.dispatchEvent(new Event("resize"));
  }, KEYBOARD);

  const viewport = page.viewportSize()!;
  const box = async () => (await sheet.boundingBox())!;
  await expect.poll(async () => Math.round((await box()).y + (await box()).height)).toBe(viewport.height - KEYBOARD);
  const fullHeight = (await box()).height;
  expect(fullHeight).toBeLessThanOrEqual(viewport.height - KEYBOARD);

  // One result: the sheet keeps its height, so nothing slides under the keyboard.
  await field.fill("netf");
  await expect(sheet.getByRole("option")).toHaveCount(1);
  expect((await box()).height).toBeCloseTo(fullHeight, 0);
  await expect(field).toBeInViewport();

  // Cleared: the long list scrolls inside the sheet; the title and field stay put.
  await field.fill("");
  const results = sheet.getByRole("listbox");
  await results.evaluate((el) => el.scrollTo({ top: 600 }));
  await expect(title).toBeInViewport();
  await expect(field).toBeInViewport();
  expect((await box()).height).toBeCloseTo(fullHeight, 0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // New words start the list from the top.
  await field.fill("apple");
  await expect.poll(() => results.evaluate((el) => el.scrollTop)).toBe(0);
});

test("the landing page answers on the first screen and leads to both tools", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Are you paying for something twice?" })).toBeVisible();
  // The tools' header is not part of the landing page.
  await expect(page.getByRole("heading", { name: "Already paid for." })).toBeHidden();

  // A first visit shows an example, worked out by the real engine.
  const answer = page.locator("#answer");
  await expect(page.getByText("This is an example.")).toBeVisible();
  await expect(answer.locator('.lp-pill[data-twice="true"]', { hasText: "Netflix" }).first()).toBeVisible();

  // The first tap replaces the example with the visitor's own list.
  await chip(page, "Barclays Blue Rewards").click();
  await expect(chip(page, "Barclays Blue Rewards")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "Sky Ultimate TV")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("This is an example.")).toBeHidden();
  await expect(answer.locator(".lp-pill", { hasText: "Apple TV" })).toBeVisible();

  // Paying for Apple TV as well shows it twice, with the saving in pounds and pence.
  await chip(page, "Apple TV").click();
  await expect(answer.locator('.lp-pill[data-twice="true"]', { hasText: "Apple TV" })).toBeVisible();
  await expect(answer.locator(".lp-save .visually-hidden")).toHaveText(/^£\d+\.\d\d$/);

  // The checker carries on with the same choices.
  await answer.getByRole("link", { name: "Open the full checker" }).click();
  await expect(page).toHaveURL(/\/check$/);
  await expect(page.getByRole("heading", { name: "Already paid for." })).toBeVisible();
  await expect(paidFor(page, "Barclays Blue Rewards")).toBeVisible();

  await page.goto("/");
  await page.getByRole("link", { name: "Find the cheapest way to get it" }).click();
  await expect(page).toHaveURL(/\/mix$/);
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Find the cheapest mix" })).toBeVisible();
  // Closing the mix leaves you on the checker behind it.
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/check$/);
});

test("the front page finds any plan, and clears with a way back", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Search all \d+ plans$/ }).click();
  await page.getByRole("combobox").fill("apple one fam");
  await page.keyboard.press("Enter");
  // It becomes a chip like the rest, and the visitor's own list starts with it.
  await expect(chip(page, "Apple One Family")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "Sky Ultimate TV")).toHaveAttribute("aria-pressed", "false");

  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(chip(page, "Apple One Family")).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(chip(page, "Apple One Family")).toHaveAttribute("aria-pressed", "true");
});

test("a tap sends the perks out of the plan; the keyboard gets the answer at once", async ({ page }) => {
  test.skip(phone(page), "the answer is below the plans on a phone, so nothing flies");
  await page.goto("/");
  const moving = () => page.locator("#answer").evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => !(a instanceof CSSTransition)).length);
  // Each choice is read in the frame it happens, before the motion can end.
  const choose = (name: string, detail: number) =>
    chip(page, name).evaluate((el, d) => {
      el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: d }));
      return new Promise<number>((done) =>
        requestAnimationFrame(() =>
          done(
            document
              .querySelector("#answer")!
              .getAnimations({ subtree: true })
              .filter((a) => !(a instanceof CSSTransition)).length,
          ),
        ),
      );
    }, detail);
  expect(await choose("Sky Ultimate TV", 1)).toBeGreaterThan(3);
  await expect.poll(moving).toBe(0);
  expect(await choose("Monzo Perks", 0)).toBe(0);
  await expect(page.locator("#answer")).toContainText("From Monzo Perks");
});

test("the landing page changes instantly under reduced motion", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  await page.locator(".lp-chip", { hasText: /^Sky Ultimate TV$/ }).click();
  const pill = page.locator("#answer .lp-pill").first();
  await expect(pill).toBeVisible();
  // The site-wide reduced-motion rule leaves at most a 0.01ms transition.
  const seconds = await pill.evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration));
  expect(seconds).toBeLessThan(0.001);
  await expect(pill).toHaveCSS("opacity", "1");
  await context.close();
});

test("the cheapest mix covers what you want", async ({ page }) => {
  await page.getByRole("button", { name: "Find the cheapest mix" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Add Netflix" }).click();
  await sheet.getByRole("button", { name: "Add Disney+" }).click();
  const first = sheet.locator(".combo").first();
  await expect(first.locator(".combo-flag")).toHaveText("Cheapest");
  await expect(first.locator(".combo-price")).toHaveText(/^£\d+\.\d\d$/);
  await expect(first).toContainText("Netflix");
  await expect(first).toContainText("Disney+");
  // A wish comes off with one tap.
  await sheet.getByRole("button", { name: /^Disney\+.*remove/ }).click();
  await expect(sheet.locator(".combo").first()).not.toContainText("Disney+");
});

test("a new-customer offer counts once you say it applies", async ({ page }) => {
  // Someone on yearly Uber One, paid to Uber, who wants Disney+.
  await page.evaluate(() => {
    const wire = { v: 1, p: ["uber-one"], a: ["uber-one"] };
    localStorage.setItem("unbundle:v1", btoa(JSON.stringify(wire)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""));
    localStorage.setItem("unbundle:wish:v1", JSON.stringify({ wishes: ["disney-plus"], exclude: [], useOwned: true }));
  });
  await page.goto("/check");
  await page.getByRole("button", { name: "Find the cheapest mix" }).click();
  const sheet = page.getByRole("dialog");
  const first = sheet.locator(".combo").first();
  // Not counted yet: Disney+ costs money, and the card says why it could be free.
  await expect(first.locator(".combo-price")).not.toHaveText("£0.00");
  await expect(first).toContainText("could be free with Uber One");
  await sheet.getByRole("checkbox", { name: "I don’t have Disney+ right now" }).check();
  await expect(first.locator(".combo-price")).toHaveText("£0.00");
  await expect(first).toContainText("Disney+ (Standard)");
  await expect(first).not.toContainText("could be free");
  // Monthly Uber One does not qualify.
  await sheet.getByRole("checkbox", { name: "My Uber One is billed yearly" }).uncheck();
  await expect(sheet.locator(".combo").first().locator(".combo-price")).not.toHaveText("£0.00");
});

test("a shared link restores the sender's selection", async ({ page }) => {
  await plan(page, "Sky Ultimate TV").click();
  const encoded = await page.evaluate(() => localStorage.getItem("unbundle:v1"));
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/s/${encoded}`);
  await expect(paidFor(page, "Sky Ultimate TV")).toBeVisible();
  await expect(page).toHaveURL(/\/check$/);

  // It says whose plans these are, and leads to your own without keeping theirs.
  await expect(page.getByText("These are someone else's plans.")).toBeVisible();
  await page.getByRole("button", { name: "Check my own plans" }).click();
  await expect(page.getByText("These are someone else's plans.")).toBeHidden();
  await expect(page.getByText("Tap what you pay for.", { exact: true })).toBeVisible();
});

test("data freshness page lists sources", async ({ page }) => {
  await page.goto("/status");
  await expect(page.getByRole("heading", { name: "Data freshness" })).toBeVisible();
  await expect(page.locator("tbody tr").first()).toBeVisible();
});

test("on a phone, a subscription is one tap in the picker", async ({ page }) => {
  test.skip(!phone(page), "the desktop graph has its own pay-too buttons");
  await plan(page, "Sky Ultimate TV").click();
  const picker = page.locator(".picker-group", { hasText: "Subscriptions" });
  await picker.getByRole("button", { name: "Netflix", exact: true }).click();
  await expect(picker.getByRole("button", { name: "Netflix", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(doubled(page, "Netflix", 2)).toBeVisible();
  await expect(picker.getByRole("button", { name: "Xbox Game Pass Ultimate", exact: true })).toBeVisible();
});

test("small laptops get the card layout, so nothing runs under the panel", async ({ browser }) => {
  for (const width of [1100, 1200]) {
    const context = await browser.newContext({ viewport: { width, height: 800 } });
    const page = await context.newPage();
    await page.goto("/check");
    await plan(page, "Sky Ultimate TV").click();
    if (width < 1200) {
      await expect(page.locator("article.m-card").first()).toBeVisible();
      await expect(page.locator("#saving")).toBeHidden();
    } else {
      const panel = await page.locator("#saving").boundingBox();
      const rights = await page.locator(".graph .node").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().right));
      expect(panel).not.toBeNull();
      expect(Math.max(...rights)).toBeLessThan(panel!.x);
      // Nothing is cut short, doubled perks with their badge and price included.
      await plan(page, "Monzo Perks").click();
      await payToo(page, "Uber One").click();
      const cut = await page.locator(".graph .node-name").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
      expect(cut).toEqual([]);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await context.close();
  }
});

test("reduced motion still updates state instantly", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/check");
  await plan(page, "Sky Ultimate TV").click();
  await expect(payToo(page, "Netflix")).toBeVisible();
  await context.close();
});

test("the sheet springs back from a slow pull and closes on a flick", async ({ page, context }, info) => {
  test.skip(info.project.name !== "mobile", "drag to dismiss is a touch gesture");
  const cdp = await context.newCDPSession(page);
  // Explicit timestamps make the finger's speed exact.
  let clock = Date.now() / 1000;
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", y: number, ms: number) => {
    clock += ms / 1000;
    return cdp.send("Input.dispatchTouchEvent", {
      type,
      timestamp: clock,
      touchPoints: type === "touchEnd" ? [] : [{ x: 200, y }],
    });
  };
  const sheet = page.getByRole("dialog");
  await plan(page, "Sky Ultimate TV").click();
  await details(page, "Netflix").click();
  await expect(sheet).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
  const box = (await page.locator(".sheet-handle").boundingBox())!;
  const y = box.y + box.height / 2;

  // 60px at 0.15px/ms, then the finger stops before lifting: stays open.
  await touch("touchStart", y, 0);
  for (let i = 1; i <= 10; i++) await touch("touchMove", y + i * 6, 40);
  await expect(sheet).toHaveCSS("transform", /, 5\d\)$/);
  await touch("touchEnd", y + 60, 150);
  await expect(sheet).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
  await expect(sheet).toHaveAttribute("data-open", "true");

  // 48px in 64ms: a flick closes it.
  await touch("touchStart", y, 500);
  for (let i = 1; i <= 4; i++) await touch("touchMove", y + i * 12, 16);
  await touch("touchEnd", y + 48, 8);
  await expect(sheet).toBeHidden();
});

test("works by keyboard alone", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "keyboard walkthrough runs on the desktop layout");
  await page.goto("/check");
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent ?? "");

  // Select a plan and a perk it includes with Space.
  await page.getByRole("button", { name: /^Sky Ultimate TV/ }).focus();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: /^Netflix, included/ }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: /^Netflix ×2.*paid more than once/ })).toBeVisible();

  // Details open with Enter and close with Escape, giving focus back.
  await page.keyboard.press("Tab");
  expect(await focused()).toBe("Details for Netflix");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await focused()).toBe("Details for Netflix");

  // Search takes typing straight away, even before the sheet finishes opening.
  await page.getByRole("button", { name: "Search" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.type("apple one fam");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /^Apple One Family .*, you pay for this/ })).toBeVisible();

  // On arrival the first Tab offers a skip past the graph to the saving and share.
  await page.reload();
  await page.getByRole("button", { name: /^Netflix ×2.*paid more than once/ }).waitFor();
  await page.keyboard.press("Tab");
  expect(await focused()).toBe("Skip to your saving");
  await page.keyboard.press("Enter");
  let presses = 0;
  while (presses++ < 10 && (await focused()) !== "Share my graph") await page.keyboard.press("Tab");
  expect(await focused()).toBe("Share my graph");
});

test("a plan's page answers the question, counts a double and hands your list on", async ({ page }) => {
  await page.goto("/plans");
  await page.getByRole("searchbox").fill("sky netflix");
  await expect(page.locator(".pp-cards a")).toHaveCount(2);
  await page.getByRole("link", { name: /^Sky Ultimate TV/ }).click();
  await expect(page).toHaveURL(/\/plans\/sky-ultimate-tv$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What does Sky Ultimate TV include?");
  await expect(page).toHaveTitle(/What does Sky Ultimate TV include\?/);

  // Saying you pay for something too must not move what is under your finger.
  const netflix = page.getByRole("button", { name: "I pay too for Netflix" });
  const place = () => netflix.evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
  const before = await place();
  await netflix.click();
  await expect(netflix).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("a month you'd pay twice.")).toBeVisible();
  await expect(page.locator(".pp-item", { hasText: "Netflix" }).getByRole("link", { name: "How to cancel Netflix" })).toHaveAttribute("href", /netflix\.com/);
  expect(await place()).toBe(before);

  await page.getByRole("link", { name: "Add to my plans" }).click();
  await expect(page).toHaveURL(/\/check$/);
  await expect(paidFor(page, "Sky Ultimate TV")).toBeVisible();
  await expect(doubled(page, "Netflix", 2)).toBeVisible();

  // Back on the page, it remembers. Untick it there, and the list follows.
  await page.goto("/plans/sky-ultimate-tv");
  await expect(netflix).toHaveAttribute("aria-pressed", "true");
  await netflix.click();
  await page.getByRole("link", { name: "Update my plans" }).click();
  await expect(paidFor(page, "Sky Ultimate TV")).toBeVisible();
  await expect(doubled(page, "Netflix", 2)).toBeHidden();
});

test("a subscription's page leads from the plans to each plan that includes it", async ({ page }) => {
  await page.goto("/plans");
  await page.getByRole("link", { name: "Uber One", exact: true }).click();
  await expect(page).toHaveURL(/\/with\/uber-one$/);
  await expect(page).toHaveTitle(/Which UK bank accounts include Uber One\?/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Which UK bank accounts include Uber One?");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.locator(".pp-cards").getByRole("link", { name: /^Monzo Max/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What does Monzo Max include?");
  await page.locator(".pp-item").getByRole("link", { name: "Uber One", exact: true }).click();
  await expect(page).toHaveURL(/\/(with|plans)\/uber-one$/);
});

test("two plans can be put side by side, from either plan's page", async ({ page }) => {
  await page.goto("/plans/monzo-max");
  await page.getByRole("link", { name: "Monzo Perks vs Monzo Max" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Monzo Perks vs Monzo Max");
  await expect(page.getByRole("row", { name: "Travel insurance No Included" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("a mistyped address says so, in the browser and to a search engine", async ({ page }) => {
  expect((await page.goto("/nonsense-page"))!.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("There's nothing here.");
  await page.getByRole("link", { name: "see every plan" }).click();
  await expect(page).toHaveURL(/\/plans$/);
});

test("a plan's page can be read with no script at all", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto("/plans/ee-full-works");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByText(/^EE Full Works lets you pick one of/)).toBeVisible();
  await expect(page.locator(".pp-item")).toHaveCount(5);
  await page.locator(".pp-item").getByRole("link", { name: "Apple One", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^What does Apple One/);

  expect((await page.goto("/plans/no-such-plan"))!.status()).toBe(404);
  await page.getByRole("link", { name: "See every plan we've checked" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What does your plan include?");
  await context.close();
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`pages ${reducedMotion === "reduce" ? "change at once under reduced motion" : "crossfade when you follow a link"}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, reducedMotion });
    await context.addInitScript(() => {
      addEventListener("pagereveal", (e) => {
        (window as unknown as { faded: boolean }).faded = (e as Event & { viewTransition: unknown }).viewTransition !== null;
      });
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const faded = () => page.evaluate(() => (window as unknown as { faded?: boolean }).faded);

    await page.goto("/plans");
    await page.getByRole("link", { name: /^Sky Ultimate TV/ }).click();
    await expect(page).toHaveURL(/sky-ultimate-tv$/);
    await expect.poll(faded).toBe(reducedMotion !== "reduce");
    await page.getByRole("link", { name: "Add to my plans" }).click();
    await expect(page).toHaveURL(/\/check$/);
    await expect.poll(faded).toBe(reducedMotion !== "reduce");
    expect(errors).toEqual([]);
    await context.close();
  });
}
