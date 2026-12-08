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
  await expect(page.getByRole("button", { name: /^Netflix, included, you get it 2 times/ })).toBeVisible();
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
  await expect(page.getByRole("button", { name: /^Apple One Family, you pay for this/ })).toBeVisible();
});

test("a shared link restores the sender's selection", async ({ page }) => {
  await page.getByRole("button", { name: /^Sky Ultimate TV/ }).click();
  const encoded = await page.evaluate(() => localStorage.getItem("unbundle:v1"));
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/s/${encoded}`);
  await expect(page.getByRole("button", { name: /^Sky Ultimate TV, you pay for this/ })).toBeVisible();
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
