import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { assertTimezone } from "./journal/day";
import { createJournal } from "./journal/journal";
import { createSupabaseEntryRepository } from "./journal/supabase-entry-repository";
import { createSupabaseTagRepository } from "./journal/supabase-tag-repository";

// Wires the journal to the real services for one request. Tests build their own.
export async function journalForRequest() {
  const supabase = await createClient();
  return createJournal({
    entries: createSupabaseEntryRepository(supabase),
    tags: createSupabaseTagRepository(supabase),
    clock: { now: () => new Date() },
  });
}

export const TIMEZONE_COOKIE = "tz";

// The browser stores its timezone in a cookie (see TimezoneSync); UTC until it has.
export async function requestTimezone() {
  const timezone = (await cookies()).get(TIMEZONE_COOKIE)?.value;
  if (!timezone) return "UTC";
  try {
    assertTimezone(timezone);
    return timezone;
  } catch {
    return "UTC";
  }
}
