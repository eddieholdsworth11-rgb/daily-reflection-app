import { expect, test } from "@playwright/test";
import { formatDay } from "../src/app/_shared/format-day";
import { addDays, browserToday } from "./support/days";
import { signInAsNewUser } from "./support/sign-in";

// Locally and in CI there is no ANTHROPIC_API_KEY, so Tidy up uses the stand-in from
// src/server/ai/local-fake-pipeline.ts, which capitalises and adds a full stop.

test("Tidy up is opt-in, and keeps the words as typed beside the tidied copy", async ({ page }) => {
  await signInAsNewUser(page, "e2e-tidy");
  const textBox = page.getByLabel("How was your Day?");
  const tidyUp = page.getByRole("button", { name: "Tidy up" });

  // Nothing to tidy until there are saved words.
  await expect(tidyUp).toHaveCount(0);
  await textBox.fill("went for a run");
  await expect(tidyUp).toHaveCount(0);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  // Saving did not tidy anything up on its own.
  await expect(page.getByTestId("journal-version")).toHaveCount(0);
  await tidyUp.click();
  await expect(page.getByTestId("journal-version")).toHaveText("Went for a run.");
  await expect(textBox).toHaveValue("went for a run");

  // Tidying didn't change the Entry's version, so editing and saving still works.
  await textBox.fill("went for a long run");
  await expect(page.getByTestId("journal-version")).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  // New words clear the old tidied copy, and Tidy up is offered again.
  await expect(page.getByTestId("journal-version")).toHaveCount(0);
  await expect(tidyUp).toBeVisible();

  // The journal page shows both.
  await page.goto(`/history/${await browserToday(page)}`);
  await page.getByRole("button", { name: "Tidy up" }).click();
  await expect(page.getByTestId("journal-version")).toHaveText("Went for a long run.");
  await expect(page.getByRole("heading", { name: "Your words" })).toBeVisible();
  await expect(page.getByText("went for a long run", { exact: true })).toBeVisible();
});

test("Settings chooses how much Tidy up may change", async ({ page }) => {
  await signInAsNewUser(page, "e2e-tidy-settings");
  await page.goto("/settings");
  await expect(page.getByLabel("Punctuation and spelling only")).toBeChecked();
  await page.getByLabel(/Also add small missing words/).check();
  await page.getByRole("region", { name: "Tidy up" }).getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("region", { name: "Tidy up" }).getByText("Saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/Also add small missing words/)).toBeChecked();
});

test("the streak counts up on save, and a late Entry can win it back", async ({ page }) => {
  await signInAsNewUser(page, "e2e-streak");
  const today = await browserToday(page);
  const streak = page.getByTestId("streak");
  await expect(streak).toContainText("Save tonight to start your streak.");

  // Two Days ago gets a late Entry, so yesterday is the gap that breaks it.
  const twoBack = addDays(today, -2);
  await page.goto(`/history/${twoBack}`);
  await expect(page.getByText("You missed this Day.")).toBeVisible();
  await page.getByLabel("How was your Day?").fill("A late one.");
  await page.getByRole("button", { name: "Save late Entry" }).click();
  await expect(page.getByText("Added late")).toBeVisible();

  await page.goto("/");
  const yesterday = addDays(today, -1);
  await expect(streak).toContainText(`You missed ${formatDay(yesterday)}. Add a late Entry to get back to a 2-day streak.`);
  await page.getByLabel("How was your Day?").fill("Today.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(streak).toContainText("1 day in a row");
  await expect(streak).toContainText("get back to a 3-day streak.");

  await streak.getByRole("link", { name: "Add a late Entry" }).click();
  await expect(page.getByText("You missed this Day.")).toBeVisible();
  // Next keeps the Today screen mounted but hidden, so use the form that's showing.
  await page.getByLabel("How was your Day?").filter({ visible: true }).fill("Yesterday, late.");
  await page.getByRole("button", { name: "Save late Entry" }).click();
  await expect(page.getByText("Added late")).toBeVisible();

  await page.goto("/");
  await expect(streak).toContainText("3 days in a row");
  await expect(streak.getByRole("note")).toHaveCount(0);
});
