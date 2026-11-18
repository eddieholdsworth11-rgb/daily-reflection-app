import { expect, test } from "@playwright/test";
import { signInAsNewUser } from "./support/sign-in";

test("the reminder time and repeats can be changed in Settings", async ({ page }) => {
  await signInAsNewUser(page, "e2e-reminders");
  await page.getByRole("link", { name: "Settings" }).click();

  const time = page.getByLabel("Remind me at");
  const repeats = page.getByLabel("Repeat every 30 minutes until 10:30pm");
  await expect(time).toHaveValue("21:00");
  await expect(repeats).toBeChecked();

  await time.fill("20:15");
  await repeats.uncheck();
  await page.getByRole("button", { name: "Save reminders" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Remind me at")).toHaveValue("20:15");
  await expect(page.getByLabel("Repeat every 30 minutes until 10:30pm")).not.toBeChecked();
});

test("each device says how to turn reminders on", async ({ page }, testInfo) => {
  await signInAsNewUser(page, "e2e-reminders-device");
  await page.goto("/settings");
  const device = page.getByLabel("This device");

  if (testInfo.project.name === "iphone") {
    // Safari only allows notifications for apps added to the Home Screen.
    await expect(device).toContainText("add this app to your Home Screen first");
  } else if (process.env.CI) {
    // The production build runs the service worker. Headless Chrome always reports notifications as
    // blocked (even when allowed), so the Turn on button is checked by hand on a real device.
    await expect(device).toContainText("Notifications are blocked for this app.");
  } else {
    await expect(device).toContainText("Reminders work in the installed app.");
  }
});

test("the scheduler's address refuses callers without the shared secret", async ({ request }) => {
  const anonymous = await request.post("/api/nudges");
  expect(anonymous.status()).toBe(401);
  const wrong = await request.post("/api/nudges", { headers: { Authorization: "Bearer not-the-secret" } });
  expect(wrong.status()).toBe(401);

  const scheduler = await request.post("/api/nudges", { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
  expect(scheduler.status()).toBe(200);
  expect(await scheduler.json()).toHaveProperty("sent");
});
