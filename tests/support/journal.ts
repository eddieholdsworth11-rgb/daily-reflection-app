import { createJournal } from "@/server/journal/journal";
import type { Clock } from "@/server/journal/ports";
import { createSupabaseEntryRepository } from "@/server/journal/supabase-entry-repository";
import { createSupabaseNudgeSettingsRepository } from "@/server/journal/supabase-nudge-settings-repository";
import { createSupabaseTagRepository } from "@/server/journal/supabase-tag-repository";
import { createSupabaseJournalSettingsRepository } from "@/server/journal/supabase-journal-settings-repository";
import type { AiPipeline } from "@/server/journal/ports";
import { fakeAiPipeline, fixedClock } from "./fakes";
import type { TestUser } from "./users";

// The same journal the app builds in src/server/composition.ts, with the
// outside services swapped for fakes. Defaults to midday 17 Nov 2026 in UTC.
export function journalFor(
  user: TestUser,
  { clock = fixedClock("2026-11-17T12:00:00Z"), ai = fakeAiPipeline() }: { clock?: Clock; ai?: AiPipeline | null } = {},
) {
  return createJournal({
    entries: createSupabaseEntryRepository(user.supabase),
    tags: createSupabaseTagRepository(user.supabase),
    nudgeSettings: createSupabaseNudgeSettingsRepository(user.supabase),
    journalSettings: createSupabaseJournalSettingsRepository(user.supabase),
    ai,
    clock,
  });
}

export const noScores = { happiness: null, contentment: null, productivity: null };
