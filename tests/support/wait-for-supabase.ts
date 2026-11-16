import { createClient } from "@supabase/supabase-js";

const MAILPIT_URL = process.env.LOCAL_MAILPIT_URL ?? "http://127.0.0.1:54324";

// Waits until local Supabase sends sign-in emails with our template.
// Straight after `supabase start`, the auth service can still be using its
// default template, because it loads ours a few seconds later. Tests run
// before then would read an email with no code in it.
export async function waitForSupabase(timeoutMs = 60_000) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const email = `ready-${Date.now()}@example.test`;
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (!error && (await probeUsesOurTemplate(email))) return;
    await new Promise((r) => setTimeout(r, 1_000));
  }
  throw new Error("Local Supabase is not sending sign-in emails with our template. Is `npm run db:start` running?");
}

async function probeUsesOurTemplate(to: string) {
  for (let i = 0; i < 10; i++) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const { messages } = (await res.json()) as { messages: { Subject: string }[] };
    if (messages?.length) return messages[0].Subject === "Your Daily Reflection sign-in link";
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}
