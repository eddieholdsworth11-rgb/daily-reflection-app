import { expect, test, type Page } from "@playwright/test";
import { signInAsNewUser } from "./support/sign-in";

const textBox = (page: Page) => page.getByLabel("How was your Day?");

function draftKeys(page: Page) {
  return page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("entry-draft:")));
}

test("unsaved words and slider positions survive closing the app", async ({ page }) => {
  await signInAsNewUser(page, "e2e-draft-restore");
  await textBox(page).fill("Half-written thought");
  await page.getByRole("slider", { name: "Contentment" }).fill("8");

  await page.reload();
  await expect(textBox(page)).toHaveValue("Half-written thought");
  await expect(page.getByRole("slider", { name: "Contentment" })).toHaveAttribute("aria-valuetext", "8");
  await expect(page.getByText("Unsaved changes restored.")).toBeVisible();
});

test("the draft is cleared once the Entry saves", async ({ page }) => {
  await signInAsNewUser(page, "e2e-draft-clear");
  await textBox(page).fill("Saving this one.");
  await expect.poll(() => draftKeys(page)).toHaveLength(1);

  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await expect.poll(() => draftKeys(page)).toHaveLength(0);

  await page.reload();
  await expect(textBox(page)).toHaveValue("Saving this one.");
  await expect(page.getByText("Unsaved changes restored.")).toHaveCount(0);
});

test("a draft from an ended Day is kept aside, not put into today's Entry", async ({ page }) => {
  await signInAsNewUser(page, "e2e-draft-old");
  await textBox(page).fill("Written last night, never saved.");
  await expect.poll(() => draftKeys(page)).toHaveLength(1);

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
  await expect(textBox(page)).toHaveValue("");
  const notice = page.getByRole("note");
  await expect(notice).toContainText("That Day has ended, so it was not added to today's Entry.");
  await notice.getByText("Show it").click();
  await expect(notice.getByText("Written last night, never saved.")).toBeVisible();

  await notice.getByRole("button", { name: "Discard this draft" }).click();
  await expect(page.getByRole("note")).toHaveCount(0);
  await expect.poll(() => draftKeys(page)).toHaveLength(0);
});

test("a Save with no signal says it has not saved yet, then goes through when the signal returns", async ({ page, context }) => {
  await signInAsNewUser(page, "e2e-offline-save");
  await textBox(page).fill("Written in a tunnel.");

  await context.setOffline(true);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("No signal, so this has not saved yet.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Waiting for signal…" })).toBeDisabled();
  expect(await draftKeys(page)).toHaveLength(1);

  await context.setOffline(false);
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => draftKeys(page)).toHaveLength(0);

  await page.reload();
  await expect(textBox(page)).toHaveValue("Written in a tunnel.");
});

test("after the first visit, the app opens with no signal at all", async ({ page, context }) => {
  test.skip(!process.env.CI, "The service worker only runs in production builds (CI=true npm run test:e2e).");
  await signInAsNewUser(page, "e2e-offline-open");
  await page.evaluate(() => navigator.serviceWorker.ready);
  // One controlled visit, so the page and its code are in the cache.
  await page.reload();
  await expect(textBox(page)).toBeVisible();
  await textBox(page).fill("Drafted before the signal went.");
  await expect.poll(() => draftKeys(page)).toHaveLength(1);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await expect(textBox(page)).toHaveValue("Drafted before the signal went.");
  await context.setOffline(false);
});
