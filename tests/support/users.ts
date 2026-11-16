import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/server/database.types";
import { latestSignInEmail, uniqueEmail } from "./mailpit";

export type TestUser = { id: string; email: string; supabase: SupabaseClient<Database> };

// A brand-new user, signed in the way the app does it: email code via Mailpit.
export async function signedInUser(label: string): Promise<TestUser> {
  const email = uniqueEmail(label);
  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  await supabase.auth.signInWithOtp({ email });
  const { code } = await latestSignInEmail(email);
  const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
  if (error || !data.user) throw new Error(`Could not sign in ${email}: ${error?.message}`);
  return { id: data.user.id, email, supabase };
}
