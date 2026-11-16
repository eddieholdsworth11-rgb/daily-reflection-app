// Reads sign-in emails from the local Supabase test inbox (Mailpit), so tests
// can follow the magic link or type the code without sending real email.

const MAILPIT_URL = process.env.LOCAL_MAILPIT_URL ?? "http://127.0.0.1:54324";

export type SignInEmail = { link: string; code: string };

export function uniqueEmail(label: string) {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
}

export async function latestSignInEmail(to: string, timeoutMs = 10_000): Promise<SignInEmail> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const search = await fetch(
      `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
    );
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    if (messages?.length) {
      const res = await fetch(`${MAILPIT_URL}/api/v1/message/${messages[0].ID}`);
      const { HTML } = (await res.json()) as { HTML: string };
      const link = HTML.match(/href="([^"]*\/auth\/confirm\?[^"]*)"/)?.[1];
      const code = HTML.match(/>\s*(\d{6})\s*</)?.[1];
      if (!link || !code) throw new Error("Sign-in email is missing its link or code");
      return { link: link.replaceAll("&amp;", "&"), code };
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No sign-in email arrived for ${to}`);
}
