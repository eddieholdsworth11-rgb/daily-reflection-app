import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { assertTimezone } from "./journal/day";
import { createJournal } from "./journal/journal";
import { createSupabaseEntryRepository } from "./journal/supabase-entry-repository";
import { createSupabaseNudgeSettingsRepository } from "./journal/supabase-nudge-settings-repository";
import { createSupabaseTagRepository } from "./journal/supabase-tag-repository";
import { createSupabaseJournalSettingsRepository } from "./journal/supabase-journal-settings-repository";
import { anthropicPipelineFromEnv } from "./ai/anthropic-pipeline";
import { localFakePipelineFromEnv } from "./ai/local-fake-pipeline";
import { groqTranscriberFromEnv } from "./speech/groq-transcriber";
import { localFakeTranscriberFromEnv } from "./speech/local-fake-transcriber";
import { createNudger, NUDGE_MESSAGE } from "./journal/nudger";
import { createSupabaseNudgeRepository } from "./journal/supabase-nudge-repository";
import { createWebPushSender, vapidKeysFromEnv } from "./push/web-push-sender";
import type { Database } from "./database.types";

// Wires the journal to the real services for one request. Tests build their own.
export async function journalForRequest() {
  const supabase = await createClient();
  return createJournal({
    entries: createSupabaseEntryRepository(supabase),
    tags: createSupabaseTagRepository(supabase),
    nudgeSettings: createSupabaseNudgeSettingsRepository(supabase),
    journalSettings: createSupabaseJournalSettingsRepository(supabase),
    ai: anthropicPipelineFromEnv() ?? localFakePipelineFromEnv(),
    transcriber: groqTranscriberFromEnv() ?? localFakeTranscriberFromEnv(),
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

// The scheduled sender acts for every user, so it uses the secret key and skips row-level
// security. Null until the secret key and push keys are set.
export function nudgerForScheduler() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const vapid = vapidKeysFromEnv();
  if (!url || !secretKey || !vapid) return null;
  const admin = createSupabaseClient<Database>(url, secretKey, { auth: { persistSession: false } });
  return createNudger({
    nudges: createSupabaseNudgeRepository(admin),
    push: createWebPushSender(vapid),
    clock: { now: () => new Date() },
  });
}

// Sends the reminder to every device of the signed-in user, to check notifications work.
export async function sendTestNudge() {
  const vapid = vapidKeysFromEnv();
  if (!vapid) return { sent: 0, configured: false };
  const journal = await journalForRequest();
  const push = createWebPushSender(vapid);
  const results = await Promise.allSettled((await journal.devices()).map((device) => push.send(device, NUDGE_MESSAGE)));
  // Devices that unsubscribed are tidied up by the next scheduled run.
  return { sent: results.filter((r) => r.status === "fulfilled" && r.value === "sent").length, configured: true };
}
