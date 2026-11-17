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

    async create(input, { isLate }) {
      // owner_id defaults to the signed-in user.
      const { data, error } = await supabase
        .from("entries")
        .insert({ entry_date: input.date, is_late: isLate, ...editableFields(input) })
        .select()
        .single();
      if (error?.code === UNIQUE_VIOLATION) return null;
      if (error) throw new Error(`Could not save the Entry: ${error.message}`);
      return toEntry(data);
    },

    async update(input, expectedUpdatedAt) {
      // Matches nothing if the Entry was saved again since expectedUpdatedAt.
      const { data, error } = await supabase
        .from("entries")
        .update(editableFields(input))
        .eq("entry_date", input.date)
        .eq("updated_at", expectedUpdatedAt)
        .select()
        .maybeSingle();
      if (error) throw new Error(`Could not save the Entry: ${error.message}`);
      return data && toEntry(data);
    },

    async listBetween(from, to, words) {
      let query = supabase
        .from("entries")
        .select()
        .gte("entry_date", from)
        .lte("entry_date", to)
        .order("entry_date", { ascending: false });
      for (const word of words) query = query.ilike("raw_text", `%${escapeLike(word)}%`);
      const { data, error } = await query;
      if (error) throw new Error(`Could not list Entries: ${error.message}`);
      return data.map(toEntry);
    },

    async hasEntryBefore(date) {
      const { count, error } = await supabase
        .from("entries")
        .select("id", { count: "exact", head: true })
        .lt("entry_date", date);
      if (error) throw new Error(`Could not check for earlier Entries: ${error.message}`);
      return (count ?? 0) > 0;
    },
  };
}

// So a typed % or _ matches itself rather than acting as a wildcard.
function escapeLike(word: string) {
  return word.replace(/[\\%_]/g, (c) => `\\${c}`);
}

const UNIQUE_VIOLATION = "23505";

function editableFields(input: EntryInput) {
  return { timezone: input.timezone, ...input.scores, raw_text: input.rawText };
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
