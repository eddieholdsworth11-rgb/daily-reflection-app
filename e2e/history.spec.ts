import { expect, test } from "@playwright/test";
import { signInAsNewUser } from "./support/sign-in";

async function saveToday(page: import("@playwright/test").Page, text: string) {
  await page.getByLabel("How was your Day?").fill(text);
  await page.getByRole("slider", { name: "Happiness" }).fill("7");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
}

test("History lists Days newest first, with missed Days shown as gaps", async ({ page }) => {
  await signInAsNewUser(page, "e2e-history");
  await saveToday(page, "Climbed the hill behind the house.");

  await page.getByRole("link", { name: "History" }).click();
  await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
  const rows = page.locator(".day-list li");
  await expect(rows).toHaveCount(30);
  await expect(rows.first()).toContainText("Climbed the hill behind the house.");
  await expect(rows.first()).toContainText("Happiness 7");
  // Days 1 to 3 back can be backfilled (ticket 06); older gaps just say No Entry.
  await expect(rows.nth(4)).toContainText("No Entry");
  // A new account has nothing earlier, so there is no further page.
  await expect(page.getByRole("link", { name: "Show earlier Days" })).toHaveCount(0);
});

test("tapping a Day opens it as a journal page", async ({ page }) => {
  await signInAsNewUser(page, "e2e-journal-page");
  await saveToday(page, "First line.\nSecond line.");

  await page.goto("/history");
  await page.getByRole("link", { name: /First line/ }).click();
  await expect(page).toHaveURL(/\/history\/\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByRole("heading", { name: "Your words" })).toBeVisible();
  await expect(page.locator(".journal-text")).toHaveText("First line.\nSecond line.");
  await expect(page.getByRole("heading", { name: "Journal version" })).toBeVisible();
  await expect(page.getByRole("article").getByText("Happiness 7")).toBeVisible();

  await page.getByRole("link", { name: "Edit today's Entry" }).click();
  await expect(page.getByLabel("How was your Day?")).toHaveValue("First line.\nSecond line.");
});

test("search shows only the Days that match", async ({ page }) => {
  await signInAsNewUser(page, "e2e-search");
  await saveToday(page, "Dinner with Sam at the harbour.");

  await page.goto("/history");
  await page.getByLabel("Search your Entries").fill("HARBOUR sam");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText(/1 matching Day for/)).toBeVisible();
  await expect(page.locator(".day-list li")).toHaveCount(1);

  await page.getByLabel("Search your Entries").fill("mountains");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText(/No Entries match/)).toBeVisible();
  await expect(page.locator(".day-list li")).toHaveCount(0);

  await page.getByRole("link", { name: "Clear search" }).click();
  await expect(page.locator(".day-list li")).toHaveCount(30);
});

test("an address that is not a date shows not found", async ({ page }) => {
  await signInAsNewUser(page, "e2e-bad-date");
  // The page streams, so the status is already sent; the not-found screen is what counts.
  await page.goto("/history/not-a-date");
  await expect(page.getByText("This page could not be found.")).toBeVisible();
});
