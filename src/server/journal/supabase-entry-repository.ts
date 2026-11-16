import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import type { Entry, EntryInput } from "./entry";
import type { EntryRepository } from "./ports";

type EntryRow = Database["public"]["Tables"]["entries"]["Row"];

// Expects a client signed in as the user, so row-level security applies.
export function createSupabaseEntryRepository(supabase: SupabaseClient<Database>): EntryRepository {
  return {
    async findByDate(date) {
      const { data, error } = await supabase
        .from("entries")
        .select()
        .eq("entry_date", date)
        .maybeSingle();
      if (error) throw new Error(`Could not load the Entry: ${error.message}`);
      return data && toEntry(data);
    },

    async upsert(input: EntryInput) {
      // owner_id defaults to the signed-in user, so the conflict check is per owner.
      const { data, error } = await supabase
        .from("entries")
        .upsert(
          {
            entry_date: input.date,
            timezone: input.timezone,
            ...input.scores,
            raw_text: input.rawText,
          },
          { onConflict: "owner_id,entry_date" },
        )
        .select()
        .single();
      if (error) throw new Error(`Could not save the Entry: ${error.message}`);
      return toEntry(data);
    },
  };
}

function toEntry(row: EntryRow): Entry {
  return {
    id: row.id,
    date: row.entry_date,
    timezone: row.timezone,
    scores: {
      happiness: row.happiness,
      contentment: row.contentment,
      productivity: row.productivity,
    },
    rawText: row.raw_text,
    journalVersion: row.journal_version,
    isLate: row.is_late,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
