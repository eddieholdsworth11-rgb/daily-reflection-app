import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // Loads .env.local, written by `npm run env:local` from the local Supabase.
    env: loadEnv("test", process.cwd(), ""),
    testTimeout: 20_000,
  },
});
