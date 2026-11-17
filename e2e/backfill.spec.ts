import { expect, test, type Page } from "@playwright/test";
import { signInAsNewUser } from "./support/sign-in";

const rows = (page: Page) => page.locator(".day-list li");

test("missed Days up to three back can be given a late Entry, once", async ({ page }) => {
  await signInAsNewUser(page, "e2e-backfill");
  await page.goto("/history");

  // Today is row 0. Rows 1 to 3 are the three Days that can still be backfilled.
  for (const i of [1, 2, 3]) await expect(rows(page).nth(i).getByRole("link", { name: "Add a late Entry" })).toBeVisible();
  await expect(rows(page).nth(4)).toContainText("No Entry");
  await expect(rows(page).nth(4).getByRole("link")).toHaveCount(0);

  await rows(page).nth(1).getByRole("link", { name: "Add a late Entry" }).click();
  await expect(page.getByText("You missed this Day.")).toBeVisible();
  await page.getByLabel("How was your Day?").fill("Forgot last night. It was a good one.");
  await page.getByRole("slider", { name: "Contentment" }).fill("7");
  await page.getByRole("button", { name: "Save late Entry" }).click();

  // Saved once, it becomes a read-only journal page.
  await expect(page.getByText("Added late")).toBeVisible();
  await expect(page.locator(".journal-text")).toHaveText("Forgot last night. It was a good one.");
  await expect(page.getByRole("button", { name: "Save late Entry" })).toHaveCount(0);

  await page.goto("/history");
  await expect(rows(page).nth(1)).toContainText("Late");
  await expect(rows(page).nth(1).getByRole("link", { name: "Add a late Entry" })).toHaveCount(0);
});

test("a draft left from last night can be added as a late Entry", async ({ page }) => {
  await signInAsNewUser(page, "e2e-backfill-draft");
  await page.getByLabel("How was your Day?").fill("Typed last night, never saved.");
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("entry-draft:")).length)).toBe(1);

  // Move the draft back a Day, as if it had been written before midnight.
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("entry-draft:"))!;
    const draft = JSON.parse(localStorage.getItem(key)!);
    const yesterday = new Date(`${draft.date}T00:00:00Z`);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    draft.date = yesterday.toISOString().slice(0, 10);
    localStorage.removeItem(key);
    localStorage.setItem(key.replace(/[^:]+$/, draft.date), JSON.stringify(draft));
  });

  await page.reload();
  await page.getByRole("note").getByRole("link", { name: "Add it as a late Entry" }).click();
  // Next keeps the Today screen mounted but hidden, so pick the visible form.
  await expect(page.getByLabel("How was your Day?").filter({ visible: true })).toHaveValue("Typed last night, never saved.");
  await page.getByRole("button", { name: "Save late Entry" }).click();
  await expect(page.getByText("Added late")).toBeVisible();

  await page.getByRole("link", { name: "Today" }).click();
  await expect(page.getByRole("note")).toHaveCount(0);
});
