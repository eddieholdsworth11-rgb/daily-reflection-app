import { expect, test, type Page } from "@playwright/test";
import { addDays, browserToday, dayIcon } from "./support/days";
import { signInAsNewUser } from "./support/sign-in";

async function saveToday(page: Page, text: string) {
  await page.getByLabel("How was your Day?").fill(text);
  await page.getByRole("slider", { name: "Happiness" }).fill("7");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
}

// Next keeps earlier screens mounted but hidden, so look only at the one showing.
const calendar = (page: Page) => page.getByRole("region", { name: "Calendar" }).filter({ visible: true });
const viewButton = (page: Page, name: "Week" | "Month" | "Year") => calendar(page).getByRole("link", { name, exact: true });

test("History opens on this month, with today's Entry highlighted", async ({ page }) => {
  await signInAsNewUser(page, "e2e-history");
  await saveToday(page, "Climbed the hill behind the house.");
  const today = await browserToday(page);

  await page.getByRole("link", { name: "History" }).click();
  await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
  await expect(viewButton(page, "Month")).toHaveAttribute("aria-current", "page");
  const month = calendar(page);
  await expect(month.getByText("1 Entry", { exact: true })).toBeVisible();
  await expect(month.locator(".month-grid .cal-day.entry")).toHaveCount(1);

  // The three Days before today can still be backfilled; those in this month show as such.
  const backfillable = [1, 2, 3].map((n) => addDays(today, -n)).filter((date) => date.slice(0, 7) === today.slice(0, 7));
  await expect(month.locator(".month-grid .cal-day.backfillable")).toHaveCount(backfillable.length);
  await expect(month.getByRole("link", { name: "Next month" })).toHaveCount(0);

  await month.getByRole("link", { name: dayIcon(today, "Entry") }).click();
  await expect(page.getByRole("heading", { name: "Your words" })).toBeVisible();
  await expect(page.locator(".journal-text")).toHaveText("Climbed the hill behind the house.");
});

test("Week view shows each Day with its words and Scores", async ({ page }) => {
  await signInAsNewUser(page, "e2e-history-week");
  await saveToday(page, "A short week view test.");

  await page.goto("/history");
  await viewButton(page, "Week").click();
  await expect(viewButton(page, "Week")).toHaveAttribute("aria-current", "page");
  const days = calendar(page).locator(".day-list li");
  await expect(days).toHaveCount(7);
  await expect(days.filter({ hasText: "A short week view test." })).toContainText("Happiness 7");
});

test("Year view shows all twelve months, and a month opens in Month view", async ({ page }) => {
  await signInAsNewUser(page, "e2e-history-year");
  await saveToday(page, "One for the year.");
  const year = (await browserToday(page)).slice(0, 4);

  await page.goto("/history?view=year");
  await expect(calendar(page).getByRole("heading", { name: year, exact: true })).toBeVisible();
  await expect(calendar(page).locator(".year-month")).toHaveCount(12);
  await expect(calendar(page).locator(".month-grid .cal-day.entry")).toHaveCount(1);

  await calendar(page).getByRole("link", { name: "January", exact: true }).click();
  await expect(calendar(page).getByRole("heading", { name: `January ${year}` })).toBeVisible();
  await expect(viewButton(page, "Month")).toHaveAttribute("aria-current", "page");
});

test("the arrows lead back to earlier months that have Entries", async ({ page }) => {
  await signInAsNewUser(page, "e2e-history-arrows");
  await saveToday(page, "This month.");
  const today = await browserToday(page);
  const nextMonth = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);

  await page.goto(`/history?view=month&date=${nextMonth.toISOString().slice(0, 10)}`);
  await expect(calendar(page).getByText("0 Entries")).toBeVisible();
  await calendar(page).getByRole("link", { name: "Previous month" }).click();
  await expect(calendar(page).locator(".month-grid .cal-day.entry")).toHaveCount(1);
});

test("a new journal shows the calendar greyed out until the first Entry", async ({ page }) => {
  await signInAsNewUser(page, "e2e-history-empty");
  await page.goto("/history");
  await expect(calendar(page).getByText("Your Days will light up here once you save your first Entry.")).toBeVisible();
  await expect(calendar(page).locator(".month-grid .cal-day.entry, .month-grid .cal-day.missed")).toHaveCount(0);
});

test("tapping a Day opens it as a journal page", async ({ page }) => {
  await signInAsNewUser(page, "e2e-journal-page");
  await saveToday(page, "First line.\nSecond line.");

  await page.goto("/history?view=week");
  await page.getByRole("link", { name: /First line/ }).click();
  await expect(page).toHaveURL(/\/history\/\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByRole("heading", { name: "Your words" })).toBeVisible();
  await expect(page.locator(".journal-text")).toHaveText("First line.\nSecond line.");
  // Tidy up is offered, not run on save.
  await expect(page.getByRole("button", { name: "Tidy up" })).toBeVisible();
  await expect(page.getByRole("article").getByText("Happiness 7")).toBeVisible();

  await page.getByRole("link", { name: "Edit today's Entry" }).click();
  await expect(page.getByLabel("How was your Day?")).toHaveValue("First line.\nSecond line.");
});

test("search hides the calendar and shows only the Days that match", async ({ page }) => {
  await signInAsNewUser(page, "e2e-search");
  await saveToday(page, "Dinner with Sam at the harbour.");

  await page.goto("/history");
  await page.getByLabel("Search your Entries").fill("HARBOUR sam");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText(/1 matching Day for/)).toBeVisible();
  await expect(calendar(page)).toHaveCount(0);
  await expect(page.locator(".day-list li").filter({ visible: true })).toHaveCount(1);

  await page.getByLabel("Search your Entries").fill("mountains");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText(/No Entries match/)).toBeVisible();

  await page.getByRole("link", { name: "Clear search" }).click();
  await expect(calendar(page)).toBeVisible();
});

test("an address that is not a date shows not found", async ({ page }) => {
  await signInAsNewUser(page, "e2e-bad-date");
  // The page streams, so the status is already sent; the not-found screen is what counts.
  await page.goto("/history/not-a-date");
  await expect(page.getByText("This page could not be found.")).toBeVisible();
});
