// Public Supabase settings. Both values are safe in the browser: the publishable
// key only grants what row-level security allows.
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. See the Commands section of CLAUDE.md.",
    );
  }
  return { url, publishableKey };
}
