import { expect, test } from "@playwright/test";
import { latestSignInEmail, uniqueEmail } from "../tests/support/mailpit";

async function requestSignIn(page: import("@playwright/test").Page, email: string) {
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByText(`We sent a sign-in link to ${email}`)).toBeVisible();
}

test("signed-out visitors see only the sign-in screen", async ({ page }) => {
  for (const path of ["/", "/history", "/settings"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(page.getByRole("button", { name: "Email me a sign-in link" })).toBeVisible();
  }
});

test("signs in with the emailed magic link", async ({ page }) => {
  const email = uniqueEmail("e2e-link");
  await requestSignIn(page, email);

  const { link } = await latestSignInEmail(email);
  await page.goto(link);

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("signed-in-as")).toHaveText(`Signed in as ${email}`);
});

test("signs in with the emailed code, as the home-screen app does", async ({ page }) => {
  const email = uniqueEmail("e2e-code");
  await requestSignIn(page, email);

  const { code } = await latestSignInEmail(email);
  await page.getByLabel("Code").fill(code);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("signed-in-as")).toHaveText(`Signed in as ${email}`);
});

test("a used or broken link returns to sign-in with a message", async ({ page }) => {
  await page.goto("/auth/confirm?token_hash=not-a-real-token&type=email");
  await expect(page).toHaveURL(/\/sign-in\/expired$/);
  await expect(page.getByText("That sign-in link has expired or was already used")).toBeVisible();
});

test("the session persists across reopening the app", async ({ page, browser }) => {
  const email = uniqueEmail("e2e-persist");
  await requestSignIn(page, email);
  const { link } = await latestSignInEmail(email);
  await page.goto(link);
  await expect(page.getByTestId("signed-in-as")).toBeVisible();

  // Auth cookies are long-lived, not session cookies that die with the browser.
  const cookies = await page.context().cookies();
  const auth = cookies.filter((c) => c.name.startsWith("sb-"));
  expect(auth.length).toBeGreaterThan(0);
  const thirtyDays = Date.now() / 1000 + 30 * 24 * 3600;
  for (const cookie of auth) expect(cookie.expires).toBeGreaterThan(thirtyDays);

  // A fresh browser with the stored cookies opens straight into the app.
  const state = await page.context().storageState();
  const reopened = await browser.newContext({ storageState: state });
  const again = await reopened.newPage();
  await again.goto("/");
  await expect(again).toHaveURL(/\/$/);
  await expect(again.getByTestId("signed-in-as")).toHaveText(`Signed in as ${email}`);
  await reopened.close();
});

test("an expired access token is refreshed without asking to sign in", async ({ page }) => {
  const email = uniqueEmail("e2e-refresh");
  await requestSignIn(page, email);
  const { link } = await latestSignInEmail(email);
  await page.goto(link);
  await expect(page.getByTestId("signed-in-as")).toBeVisible();

  // Rewrite the stored session so its access token looks expired, as it will
  // be the next evening. Only the refresh token is then usable.
  const context = page.context();
  const cookies = await context.cookies();
  const authCookies = cookies.filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name));
  const raw = authCookies
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => c.value)
    .join("");
  const json = raw.startsWith("base64-")
    ? Buffer.from(raw.slice(7), "base64url").toString("utf8")
    : decodeURIComponent(raw);
  const session = JSON.parse(json);
  session.expires_at = Math.floor(Date.now() / 1000) - 60;
  session.access_token = "expired";
  const value = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
  const baseName = authCookies[0].name.replace(/\.\d+$/, "");
  await context.clearCookies({ name: new RegExp(`^${baseName}`) });
  await context.addCookies([{ ...authCookies[0], name: baseName, value }]);

  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("signed-in-as")).toHaveText(`Signed in as ${email}`);
});

test("signing out returns to the sign-in screen", async ({ page }) => {
  const email = uniqueEmail("e2e-signout");
  await requestSignIn(page, email);
  const { link } = await latestSignInEmail(email);
  await page.goto(link);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("signing in works before the page's JavaScript has loaded", async ({ browser }) => {
  // A quick tap on a slow connection lands before JavaScript loads.
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const email = uniqueEmail("e2e-nojs");

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByText(`We sent a sign-in link to ${email}`)).toBeVisible();

  const { code } = await latestSignInEmail(email);
  await page.getByLabel("Code").fill(code);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("signed-in-as")).toHaveText(`Signed in as ${email}`);
  await context.close();
});

test("the button shows the email is being sent", async ({ page }) => {
  // Slow the form's request down so the waiting state is visible.
  await page.route("**/sign-in", async (route) => {
    if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 1_500));
    await route.continue();
  });
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(uniqueEmail("e2e-pending"));
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("button", { name: "Sending…" })).toBeDisabled();
  await expect(page.getByText("We sent a sign-in link to")).toBeVisible();
});

test("a failed send shows Supabase's reason", async ({ page }) => {
  await page.goto("/sign-in");
  // Bypass the browser's own email check to send an address Supabase rejects.
  await page.getByLabel("Email").evaluate((input: HTMLInputElement) => (input.type = "text"));
  await page.getByLabel("Email").fill("not-an-email@@");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Could not send the email:" })).toBeVisible();
});
