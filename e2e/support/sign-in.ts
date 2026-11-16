import { expect, type Page } from "@playwright/test";
import { latestSignInEmail, uniqueEmail } from "../../tests/support/mailpit";

// Signs a brand-new user in with the emailed code and lands on today's Entry screen.
export async function signInAsNewUser(page: Page, label: string) {
  const email = uniqueEmail(label);
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  const { code } = await latestSignInEmail(email);
  await page.getByLabel("Code").fill(code);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  return email;
}
