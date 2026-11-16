import { expect, test, type Page } from "@playwright/test";
import { signInAsNewUser } from "./support/sign-in";

// A fixed timezone far from UTC, so a wrong "today" would show up.
test.use({ timezoneId: "Pacific/Kiritimati" });

function localHeading(timezone: string) {
  return new Intl.DateTimeFormat("en-AU", { weekday: "long", day: "numeric", month: "long", timeZone: timezone }).format(
    new Date(),
  );
}

function slider(page: Page, name: string) {
  return page.getByRole("slider", { name });
}

test("opens straight onto today's Entry screen, in the device's timezone", async ({ page }) => {
  await signInAsNewUser(page, "e2e-entry-open");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(localHeading("Pacific/Kiritimati"))).toBeVisible();

  const textBox = page.getByLabel("How was your Day?");
  await expect(textBox).toBeVisible();
  for (const name of ["Happiness", "Contentment", "Productivity"]) {
    await expect(slider(page, name)).toHaveAttribute("aria-valuetext", "Not set");
  }
  await expect(page.getByText("How the Day felt, as a mood.")).toBeVisible();
  await expect(page.getByText("How settled and satisfied you feel about where your life is heading.")).toBeVisible();
  await expect(page.getByText("Output achieved against what you intended for the Day.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save" })).toBeVisible();

  // The text box sits above the sliders, and each slider is a thumb-sized target.
  const box = (await textBox.boundingBox())!;
  const textBoxBottom = box.y + box.height;
  const firstSlider = (await slider(page, "Happiness").boundingBox())!;
  expect(firstSlider.y).toBeGreaterThan(textBoxBottom);
  expect(firstSlider.height).toBeGreaterThanOrEqual(44);
});

test("saves text and Scores, and shows them again after reopening", async ({ page }) => {
  await signInAsNewUser(page, "e2e-entry-save");
  await page.getByLabel("How was your Day?").fill("Long walk.\nQuiet evening.");
  await slider(page, "Happiness").fill("7");
  await slider(page, "Productivity").fill("3");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("How was your Day?")).toHaveValue("Long walk.\nQuiet evening.");
  await expect(slider(page, "Happiness")).toHaveAttribute("aria-valuetext", "7");
  await expect(slider(page, "Contentment")).toHaveAttribute("aria-valuetext", "Not set");
  await expect(slider(page, "Productivity")).toHaveAttribute("aria-valuetext", "3");
});

test("saving again updates today's Entry, and a cleared Score is stored as unset", async ({ page }) => {
  await signInAsNewUser(page, "e2e-entry-update");
  await page.getByLabel("How was your Day?").fill("First version.");
  await slider(page, "Contentment").fill("6");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  await page.getByLabel("How was your Day?").fill("Second version.");
  await page.getByRole("button", { name: "Clear Contentment" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("How was your Day?")).toHaveValue("Second version.");
  await expect(slider(page, "Contentment")).toHaveAttribute("aria-valuetext", "Not set");
});

test("an empty Entry is not saved, and says why", async ({ page }) => {
  await signInAsNewUser(page, "e2e-entry-empty");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Write something or set a Score" })).toBeVisible();
});
