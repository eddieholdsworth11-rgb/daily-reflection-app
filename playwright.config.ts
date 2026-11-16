import { defineConfig, devices } from "@playwright/test";
import { loadEnv } from "vite";

// Browser tests run the real app against the local Supabase instance.
Object.assign(process.env, loadEnv("test", process.cwd(), ""));

const baseURL = "http://localhost:3000";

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
    command: process.env.CI ? "npm run build && npm run start" : "npm run dev",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
