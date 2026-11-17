import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { csvRecords } from "../tests/support/csv";
import { signInAsNewUser } from "./support/sign-in";

test("on a laptop, the Export page downloads the whole journal as a CSV file", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "laptop", "Phones get the in-progress notice instead.");
  await signInAsNewUser(page, "e2e-export");
  await page.getByLabel("How was your Day?").fill('Said "hi", then left.');
  await page.getByRole("button", { name: "exercise", exact: true }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("link", { name: "Download my journal" }).click();
  await expect(page.getByRole("heading", { name: "Export" })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Download CSV file" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^daily-reflection-\d{4}-\d{2}-\d{2}\.csv$/);

  const text = (await readFile(await download.path(), "utf8")).replace(/^﻿/, "");
  const { header, records } = csvRecords(text);
  expect(header.slice(0, 8)).toEqual([
    "date", "timezone", "happiness", "contentment", "productivity", "is_late", "raw_text", "journal_version",
  ]);
  expect(records).toHaveLength(1);
  expect(records[0]).toMatchObject({ raw_text: 'Said "hi", then left.', is_late: "0", "tag: exercise": "1" });
});

test("on a phone, the Export page says the feature is in progress, and Back returns to Settings", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "iphone", "Laptops get the download instead.");
  await signInAsNewUser(page, "e2e-export-phone");
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("link", { name: "Download my journal" }).click();

  await expect(page.getByRole("heading", { name: "Feature in progress" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Download CSV file" })).toBeHidden();
  await page.getByRole("link", { name: "Back to Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
});

test("the export is not available when signed out", async ({ page }) => {
  await page.goto("/settings/export/download");
  await expect(page).toHaveURL(/\/sign-in$/);
});
