import { expect, test, type Page } from "@playwright/test";
import { signInAsNewUser } from "./support/sign-in";

// Test browsers have no microphone, so the page gets one that plays a tone made in the browser.
// The app's own recording code then runs as it would on a phone.
async function giveMicrophone(page: Page) {
  await page.addInitScript(() => {
    MediaDevices.prototype.getUserMedia = async () => {
      const audio = new AudioContext();
      const tone = audio.createOscillator();
      const microphone = audio.createMediaStreamDestination();
      tone.connect(microphone);
      tone.start();
      return microphone.stream;
    };
  });
}

// Locally and in CI there is no GROQ_API_KEY, so speech-to-text uses the stand-in from
// src/server/speech/local-fake-transcriber.ts, which always hears "Um, this is what I said."

test("the Record button is the first control, above the text box", async ({ page }) => {
  await signInAsNewUser(page, "e2e-voice-layout");
  const record = page.getByRole("button", { name: /Record/ });
  await expect(record).toBeVisible();
  const textBox = (await page.getByLabel("How was your Day?").boundingBox())!;
  const button = (await record.boundingBox())!;
  expect(button.y).toBeLessThan(textBox.y);
  expect(button.width).toBeGreaterThan(textBox.width * 0.9);
});

test("a recording's words join the text box, to check before saving", async ({ page }) => {
  await giveMicrophone(page);
  await signInAsNewUser(page, "e2e-voice");
  const textBox = page.getByLabel("How was your Day?");
  await textBox.fill("Typed first.");

  await page.getByRole("button", { name: /Record/ }).click();
  const stop = page.getByRole("button", { name: /Stop · 0:0/ });
  await expect(stop).toBeVisible();
  await expect(page.getByRole("button", { name: /Stop · 0:01/ })).toBeVisible();
  await stop.click();

  // The filler is taken out, and nothing is saved until Save.
  await expect(textBox).toHaveValue("Typed first.\n\nThis is what I said.");
  await page.reload();
  await expect(textBox).toHaveValue("Typed first.\n\nThis is what I said.");
  await expect(page.getByText("Unsaved changes restored. Tap Save to keep them.")).toBeVisible();

  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(textBox).toHaveValue("Typed first.\n\nThis is what I said.");
});
