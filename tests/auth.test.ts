import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { latestSignInEmail, uniqueEmail } from "./support/mailpit";

// Runs against the local Supabase instance (`npm run db:start`).
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

function anonClient() {
  return createClient(url, key, { auth: { persistSession: false } });
}

describe("magic-link sign-in through Supabase authentication", () => {
  it("emails a link to /auth/confirm that signs the user in", async () => {
    const email = uniqueEmail("link");
    const supabase = anonClient();

    const { error } = await supabase.auth.signInWithOtp({ email });
    expect(error).toBeNull();

    const { link } = await latestSignInEmail(email);
    const confirm = new URL(link);
    expect(confirm.pathname).toBe("/auth/confirm");

    const { data, error: verifyError } = await supabase.auth.verifyOtp({
      token_hash: confirm.searchParams.get("token_hash")!,
      type: "email",
    });
    expect(verifyError).toBeNull();
    expect(data.session?.user.email).toBe(email);
    expect(data.session?.refresh_token).toBeTruthy();
  });

  it("emails a 6-digit code that signs the user in, for the home-screen app", async () => {
    const email = uniqueEmail("code");
    const supabase = anonClient();
    await supabase.auth.signInWithOtp({ email });

    const { code } = await latestSignInEmail(email);
    const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
    expect(error).toBeNull();
    expect(data.session?.user.email).toBe(email);
  });

  it("rejects a wrong code", async () => {
    const email = uniqueEmail("wrong");
    const supabase = anonClient();
    await supabase.auth.signInWithOtp({ email });
    await latestSignInEmail(email);

    const { data, error } = await supabase.auth.verifyOtp({ email, token: "000000", type: "email" });
    expect(error).not.toBeNull();
    expect(data.session).toBeNull();
  });
});
