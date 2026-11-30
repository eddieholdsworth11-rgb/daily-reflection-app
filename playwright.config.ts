import { defineConfig, devices } from "@playwright/test";
import { loadEnv } from "vite";

// Browser tests run the real app against the local Supabase instance.
Object.assign(process.env, loadEnv("test", process.cwd(), ""));

// E2E_PORT runs the tests on another port when 3000 is busy with something else. Tests that
// follow an emailed link need 3000, as that's where the link points.
const port = process.env.E2E_PORT ?? "3000";
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./tests/global-setup.ts",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "laptop", use: { ...devices["Desktop Chrome"] } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
  ],
  webServer: {
    command: process.env.CI ? `npm run build && npm run start -- -p ${port}` : `npm run dev -- -p ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    // Browser tests never call a real AI, even on a machine with keys in .env.local: the app
    // uses its local stand-ins instead (src/server/ai/local-fake-pipeline.ts).
    env: { ...(process.env as Record<string, string>), ANTHROPIC_API_KEY: "", GROQ_API_KEY: "", LOCAL_FAKE_AI: "on" },
  },
});
