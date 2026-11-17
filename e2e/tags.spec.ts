import { expect, test, type Page } from "@playwright/test";
import { signInAsNewUser } from "./support/sign-in";

const chip = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).filter({ visible: true });

async function save(page: Page) {
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
}

test("Tags are one-tap chips below the sliders, saved with the Entry", async ({ page }) => {
  await signInAsNewUser(page, "e2e-tags");
  const chips = page.locator(".chip");
  await expect(chips).toHaveCount(10);
  const sliderBox = (await page.getByRole("slider", { name: "Productivity" }).boundingBox())!;
  expect((await chips.first().boundingBox())!.y).toBeGreaterThan(sliderBox.y);

  await page.getByLabel("How was your Day?").fill("Run, then a book.");
  await chip(page, "exercise").click();
  await chip(page, "reading").click();
  await chip(page, "alcohol").click();
  await chip(page, "alcohol").click();
  await expect(chip(page, "exercise")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "alcohol")).toHaveAttribute("aria-pressed", "false");
  await save(page);

  await page.reload();
  await expect(chip(page, "exercise")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "reading")).toHaveAttribute("aria-pressed", "true");

  await page.goto("/history?view=week");
  await expect(page.locator(".day-list li").filter({ hasText: "Run, then a book" })).toContainText("exercise · reading");
  await page.getByRole("link", { name: /Run, then a book/ }).click();
  await expect(page.getByRole("article").getByText("exercise · reading")).toBeVisible();
});

test("Tags can be added, renamed and retired in Settings; retired ones stay on past Entries", async ({ page }) => {
  await signInAsNewUser(page, "e2e-tag-settings");
  await page.getByLabel("How was your Day?").fill("Big night out.");
  await chip(page, "alcohol").click();
  await save(page);

  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("New Tag").fill("cold swim");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByLabel("Name of cold swim")).toBeVisible();

  await page.getByLabel("Name of reading").fill("books");
  await page.getByLabel("Name of reading").locator("..").getByRole("button", { name: "Rename" }).click();
  await expect(page.getByLabel("Name of books")).toBeVisible();

  await page.getByRole("button", { name: "Retire alcohol" }).click();
  await expect(page.getByRole("button", { name: "Bring back alcohol" })).toBeVisible();

  await page.getByLabel("New Tag").fill("Books");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByText("You already have a Tag with that name.")).toBeVisible();

  await page.goto("/");
  await expect(chip(page, "cold swim")).toBeVisible();
  await expect(chip(page, "books")).toBeVisible();
  await expect(chip(page, "alcohol")).toHaveCount(0);

  await page.goto("/history?view=week");
  await expect(page.locator(".day-list li").filter({ hasText: "Big night out." })).toContainText("alcohol");
});
