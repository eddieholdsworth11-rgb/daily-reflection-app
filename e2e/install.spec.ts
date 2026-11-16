import { expect, test } from "@playwright/test";

// The pieces a phone needs to install the app full screen, with its own name
// and icon. All must load while signed out.

test("serves a web app manifest for a standalone install", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBe(true);
  const manifest = await res.json();
  expect(manifest).toMatchObject({
    name: "Daily Reflection",
    short_name: "Reflection",
    start_url: "/",
    display: "standalone",
  });
  const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
  expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
});

test("serves the app icons as PNGs", async ({ request }) => {
  for (const size of ["180", "192", "512"]) {
    const res = await request.get(`/icons/${size}`);
    expect(res.ok()).toBe(true);
    expect(res.headers()["content-type"]).toBe("image/png");
  }
});

test("the page links the manifest and iPhone home-screen settings", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", /manifest\.webmanifest/);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/icons/180");
  await expect(page.locator('meta[name="mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "Reflection");
});
