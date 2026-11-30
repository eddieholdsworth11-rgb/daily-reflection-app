import { expect, test, type Page } from "@playwright/test";
import { formatDay } from "../src/app/_shared/format-day";
import { addDays, browserToday } from "./support/days";
import { signInAsNewUser } from "./support/sign-in";

const slider = (page: Page, name: string) => page.getByRole("slider", { name }).filter({ visible: true });

test("Scores shows each Score as a line, with gaps where a Score is missing", async ({ page }, testInfo) => {
  await signInAsNewUser(page, "e2e-scores");
  const today = await browserToday(page);

  // Yesterday gets a late Entry, so Happiness has two Days in a row to join up.
  await page.goto(`/history/${addDays(today, -1)}`);
  await slider(page, "Happiness").fill("3");
  await slider(page, "Contentment").fill("8");
  await page.getByRole("button", { name: "Save late Entry" }).click();
  await expect(page.getByText("Added late")).toBeVisible();
  await page.goto("/");
  await slider(page, "Happiness").fill("7");
  await slider(page, "Productivity").fill("3");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Scores" }).click();
  await expect(page.getByRole("heading", { name: "Scores" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Month" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "All", exact: true }).click();
  await expect(page.getByRole("heading", { name: "All time" })).toBeVisible();
  await expect(page.getByText("2 Entries")).toBeVisible();

  const key = page.getByRole("list", { name: "Key" });
  await expect(key).toContainText("Happiness · average 5");
  await expect(key).toContainText("Contentment · average 8");
  await expect(key).toContainText("Productivity · average 3");

  // Happiness joins up; Contentment and Productivity have one Day each, so they're a dot, not a line.
  await expect(page.getByTestId("line-happiness").locator("path")).toHaveCount(1);
  await expect(page.getByTestId("line-contentment").locator("path")).toHaveCount(0);
  await expect(page.getByTestId("line-contentment").locator("circle")).toHaveCount(1);
  await expect(page.getByTestId("line-productivity").locator("circle")).toHaveCount(1);

  await page.getByText("Show as a table").click();
  const rows = page.locator(".score-table tbody tr");
  await expect(rows).toHaveCount(2);
  await expect(rows.last()).toContainText(formatDay(today));
  await expect(rows.last()).toContainText("7");

  if (testInfo.project.name === "laptop") {
    const chart = page.getByRole("img", { name: /Line chart of Happiness/ });
    const box = (await chart.boundingBox())!;
    await chart.hover({ position: { x: box.width - 14, y: box.height / 2 } });
    const readout = page.locator(".chart-tooltip");
    await expect(readout).toContainText(formatDay(today));
    await expect(readout).toContainText("7 Happiness");
  }
});

test("a range with no Scores says so", async ({ page }) => {
  await signInAsNewUser(page, "e2e-scores-empty");
  await page.goto("/scores?view=week");
  await expect(page.getByText("No Scores in this range yet.")).toBeVisible();
  await expect(page.getByRole("img", { name: /Line chart/ })).toHaveCount(0);
});
