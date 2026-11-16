import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

// Loads .env.local, written by `npm run env:local` from the local Supabase.
Object.assign(process.env, loadEnv("test", process.cwd(), ""));

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    globalSetup: ["tests/global-setup.ts"],
    testTimeout: 20_000,
  },
});
