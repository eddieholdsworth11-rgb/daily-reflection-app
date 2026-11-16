import { waitForSupabase } from "./support/wait-for-supabase";

// Runs once before Vitest and Playwright test runs.
export default async function globalSetup() {
  await waitForSupabase();
}
