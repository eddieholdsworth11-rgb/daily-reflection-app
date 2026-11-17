import { expect, test, type Browser, type Page } from "@playwright/test";
import { signInAsNewUser } from "./support/sign-in";

// Fixed UTC+14 with no daylight saving, so local midnight is easy to compute.
const TIMEZONE = "Pacific/Kiritimati";
test.use({ timezoneId: TIMEZONE });

// A second device signed in to the same account.
async function secondDevice(browser: Browser, first: Page) {
  const context = await browser.newContext({ storageState: await first.context().storageState(), timezoneId: TIMEZONE });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  return page;
}

async function saveText(page: Page, text: string) {
  await page.getByLabel("How was your Day?").fill(text);
  await page.getByRole("button", { name: "Save" }).click();
}

test("an Entry saved on one device opens ready to edit on the other", async ({ page, browser }) => {
  await signInAsNewUser(page, "e2e-two-devices");
  await saveText(page, "Written on the phone.");
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  const laptop = await secondDevice(browser, page);
  await expect(laptop.getByLabel("How was your Day?")).toHaveValue("Written on the phone.");
  await saveText(laptop, "Finished on the laptop.");
  await expect(laptop.getByText("Saved.", { exact: true })).toBeVisible();
  await laptop.context().close();
});

test("a device opened earlier picks up the other's Entry when you come back to it", async ({ page, browser }) => {
  await signInAsNewUser(page, "e2e-come-back");
  const laptop = await secondDevice(browser, page);

  await saveText(page, "Saved on the phone meanwhile.");
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  // What the browser fires when you switch back to the tab or app. Repeated, because the
  // page may still be loading its scripts the first time.
  await expect(async () => {
    await laptop.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(laptop.getByLabel("How was your Day?")).toHaveValue("Saved on the phone meanwhile.", { timeout: 1_000 });
  }).toPass();
  await laptop.context().close();
});

test("a stale device cannot overwrite the other's Entry", async ({ page, browser }) => {
  await signInAsNewUser(page, "e2e-stale");
  const laptop = await secondDevice(browser, page);

  await saveText(page, "Phone got there first.");
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  await saveText(laptop, "Laptop was stale.");
  await expect(laptop.getByText("This Entry was changed on another device")).toBeVisible();
  await laptop.getByRole("button", { name: "Load the latest version" }).click();
  await expect(laptop.getByLabel("How was your Day?")).toHaveValue("Phone got there first.");
  await laptop.context().close();
});

test("the Entry locks at local midnight", async ({ page }) => {
  // Start the browser's clock 30 seconds before midnight at the end of the server's today.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date());
  const [y, m, d] = today.split("-").map(Number);
  const fourteenHours = 14 * 3600 * 1000;
  await page.clock.install({ time: new Date(Date.UTC(y, m - 1, d, 23, 59, 30) - fourteenHours) });

  await signInAsNewUser(page, "e2e-midnight");
  await page.getByLabel("How was your Day?").fill("Typing as midnight arrives.");
  await expect(page.getByRole("button", { name: "Save" })).toBeVisible();

  await page.clock.fastForward("01:00");
  await expect(page.getByText("This Day ended at midnight, so its Entry is now read-only.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save" })).toHaveCount(0);
  await expect(page.getByLabel("How was your Day?")).toHaveAttribute("readonly");
  await expect(page.getByLabel("How was your Day?")).toHaveValue("Typing as midnight arrives.");
  await expect(page.getByRole("slider", { name: "Happiness" })).toBeDisabled();
});
