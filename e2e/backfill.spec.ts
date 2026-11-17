import { expect, test, type Page } from "@playwright/test";
import { formatDay } from "../src/app/_shared/format-day";
import { addDays, browserToday, dayIcon } from "./support/days";
import { signInAsNewUser } from "./support/sign-in";

// Next keeps earlier screens mounted but hidden, so look only at the one showing.
const calendar = (page: Page) => page.getByRole("region", { name: "Calendar" }).filter({ visible: true });
const monthOf = (page: Page, date: string) => page.goto(`/history?view=month&date=${date}`);

test("missed Days up to three back can be given a late Entry, once", async ({ page }) => {
  await signInAsNewUser(page, "e2e-backfill");
  const today = await browserToday(page);

  // The three Days before today can still be backfilled. The one before that cannot.
  for (const n of [1, 2, 3]) {
    const date = addDays(today, -n);
    await monthOf(page, date);
    await expect(calendar(page).getByRole("link", { name: dayIcon(date, "no Entry, add a late one") })).toBeVisible();
  }
  const tooOld = addDays(today, -4);
  await monthOf(page, tooOld);
  await expect(calendar(page).getByLabel(formatDay(tooOld), { exact: true })).toHaveClass(/inactive/);

  const yesterday = addDays(today, -1);
  await monthOf(page, yesterday);
  await calendar(page).getByRole("link", { name: dayIcon(yesterday, "no Entry, add a late one") }).click();
  await expect(page.getByText("You missed this Day.")).toBeVisible();
  await page.getByLabel("How was your Day?").fill("Forgot last night. It was a good one.");
  await page.getByRole("slider", { name: "Contentment" }).fill("7");
  await page.getByRole("button", { name: "Save late Entry" }).click();

  // Saved once, it becomes a read-only journal page.
  await expect(page.getByText("Added late")).toBeVisible();
  await expect(page.locator(".journal-text")).toHaveText("Forgot last night. It was a good one.");
  await expect(page.getByRole("button", { name: "Save late Entry" })).toHaveCount(0);

  await monthOf(page, yesterday);
  await expect(calendar(page).getByRole("link", { name: dayIcon(yesterday, "Entry, added late") })).toBeVisible();
  await page.goto(`/history?view=week&date=${yesterday}`);
  await expect(calendar(page).locator(".day-list li").filter({ hasText: "Forgot last night." })).toContainText("Late");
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
