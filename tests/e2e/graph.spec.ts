import { expect, test } from "@playwright/test";

const saving = (page: import("@playwright/test").Page) =>
  page.locator(".saving-number .visually-hidden").filter({ visible: false }).first();

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("empty state asks what you pay for", async ({ page }) => {
  await expect(page.getByText("Tap what you pay for.")).toBeVisible();
  await expect(saving(page)).toHaveText("£0.00");
});

test("a TV plan plus paying Netflix directly is an overlap", async ({ page }) => {
  await page.getByRole("button", { name: /^Sky Ultimate TV/ }).click();
  await page.getByRole("button", { name: /^Netflix, included/ }).click();
  await expect(page.getByRole("button", { name: /^Netflix ×2.*, included, paid more than once/ })).toBeVisible();
  await expect(saving(page)).toHaveText("£7.99");
});

test("Uber One received through a bank does not unlock its Disney+ offer", async ({ page }) => {
  await page.getByRole("button", { name: /^Monzo Perks/ }).click();
  await page.getByRole("button", { name: "Details for Disney+" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("New customers only").first()).toBeVisible();
  await expect(sheet.getByText("You don't have this yet.")).toBeVisible();
});

test("the perk sheet links to proof and closes with Escape", async ({ page }) => {
  await page.getByRole("button", { name: /^Sky Ultimate TV/ }).click();
  await page.getByRole("button", { name: "Details for Netflix" }).click();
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
  await expect(page.getByRole("button", { name: /^Apple One Family .*, you pay for this/ })).toBeVisible();
});

test("a shared link restores the sender's selection", async ({ page }) => {
  await page.getByRole("button", { name: /^Sky Ultimate TV/ }).click();
  const encoded = await page.evaluate(() => localStorage.getItem("unbundle:v1"));
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/s/${encoded}`);
  await expect(page.getByRole("button", { name: /^Sky Ultimate TV .*, you pay for this/ })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("data freshness page lists sources", async ({ page }) => {
  await page.goto("/status");
  await expect(page.getByRole("heading", { name: "Data freshness" })).toBeVisible();
  await expect(page.locator("tbody tr").first()).toBeVisible();
});

test("reduced motion still updates state instantly", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: /^Sky Ultimate TV/ }).click();
  await expect(page.getByRole("button", { name: /^Netflix, included/ })).toBeVisible();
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
  await page.getByRole("button", { name: "Details for Netflix" }).click();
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
  await page.goto("/");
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
