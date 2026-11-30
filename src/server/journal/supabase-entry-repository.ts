import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import type { Entry, EntryInput, ScoredDay } from "./entry";
import type { EntryRepository } from "./ports";

// Each Entry comes with its Tags, through the entry_tags table.
const WITH_TAGS = "*, entry_tags(tags(id, name, description, is_retired, position))";

type EntryRow = Database["public"]["Tables"]["entries"]["Row"] & {
  entry_tags: { tags: { id: string; name: string; description: string; is_retired: boolean; position: number } | null }[];
};

// Expects a client signed in as the user, so row-level security applies.
export function createSupabaseEntryRepository(supabase: SupabaseClient<Database>): EntryRepository {
  return {
    async findByDate(date) {
      const { data, error } = await supabase
        .from("entries")
        .select(WITH_TAGS)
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
        .select(WITH_TAGS)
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
        .select(WITH_TAGS)
        .maybeSingle();
      if (error) throw new Error(`Could not save the Entry: ${error.message}`);
      return data && toEntry(data);
    },

    async listBetween(from, to, words) {
      return allPages(() => {
        let query = supabase
          .from("entries")
          .select(WITH_TAGS)
          .gte("entry_date", from)
          .lte("entry_date", to)
          .order("entry_date", { ascending: false });
        for (const word of words) query = query.ilike("raw_text", `%${escapeLike(word)}%`);
        return query;
      });
    },

    async listAll() {
      return allPages(() => supabase.from("entries").select(WITH_TAGS).order("entry_date"));
    },

    async setTags(entryId, tagIds, proposedTagIds) {
      const { data: current, error: readError } = await supabase
        .from("entry_tags")
        .select("tag_id")
        .eq("entry_id", entryId);
      if (readError) throw new Error(`Could not load the Entry's Tags: ${readError.message}`);

      const have = new Set(current.map((row) => row.tag_id));
      const removed = [...have].filter((id) => !tagIds.includes(id));
      const added = tagIds.filter((id) => !have.has(id));

      if (removed.length) {
        const { error } = await supabase.from("entry_tags").delete().eq("entry_id", entryId).in("tag_id", removed);
        if (error) throw new Error(`Could not remove Tags: ${error.message}`);
      }
      if (added.length) {
        const { error } = await supabase
          .from("entry_tags")
          .insert(
            added.map((tag_id) => ({
              entry_id: entryId,
              tag_id,
              source: proposedTagIds.includes(tag_id) ? ("proposed_confirmed" as const) : ("manual" as const),
            })),
          );
        if (error) throw new Error(`Could not add Tags: ${error.message}`);
      }
    },

    async entryDates() {
      const dates: string[] = [];
      for (let start = 0; ; start += PAGE_SIZE) {
        const { data, error } = await supabase
          .from("entries")
          .select("entry_date")
          .order("entry_date")
          .range(start, start + PAGE_SIZE - 1);
        if (error) throw new Error(`Could not list Entry dates: ${error.message}`);
        dates.push(...data.map((row) => row.entry_date));
        if (data.length < PAGE_SIZE) return dates;
      }
    },

    async scoresBetween(from, to) {
      const days: ScoredDay[] = [];
      for (let start = 0; ; start += PAGE_SIZE) {
        const { data, error } = await supabase
          .from("entries")
          .select("entry_date, happiness, contentment, productivity")
          .gte("entry_date", from)
          .lte("entry_date", to)
          .order("entry_date")
          .range(start, start + PAGE_SIZE - 1);
        if (error) throw new Error(`Could not list Scores: ${error.message}`);
        days.push(...data.map(({ entry_date, happiness, contentment, productivity }) => ({
          date: entry_date,
          scores: { happiness, contentment, productivity },
        })));
        if (data.length < PAGE_SIZE) return days;
      }
    },

    async setJournalVersion(date, fromRawText, journalVersion) {
      // Matches nothing if the Raw text was edited while the proofread was running.
      const { data, error } = await supabase
        .from("entries")
        .update({ journal_version: journalVersion, processing_status: "processed" })
        .eq("entry_date", date)
        .eq("raw_text", fromRawText)
        .select("id");
      if (error) throw new Error(`Could not save the Journal version: ${error.message}`);
      return data.length > 0;
    },

    async firstEntryDate() {
      const { data, error } = await supabase
        .from("entries")
        .select("entry_date")
        .order("entry_date", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(`Could not find the first Entry: ${error.message}`);
      return data?.entry_date ?? null;
    },
  };
}

// The API returns at most 1,000 rows per request, so read in pages until one comes back short.
const PAGE_SIZE = 1000;

async function allPages(
  query: () => { range: (from: number, to: number) => PromiseLike<{ data: EntryRow[] | null; error: { message: string } | null }> },
): Promise<Entry[]> {
  const entries: Entry[] = [];
  for (let start = 0; ; start += PAGE_SIZE) {
    const { data, error } = await query().range(start, start + PAGE_SIZE - 1);
    if (error) throw new Error(`Could not list Entries: ${error.message}`);
    entries.push(...(data ?? []).map(toEntry));
    if (!data || data.length < PAGE_SIZE) return entries;
  }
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
    tags: row.entry_tags
      .flatMap(({ tags }) => (tags ? [tags] : []))
      .sort((a, b) => a.position - b.position)
      .map(({ id, name, description, is_retired }) => ({ id, name, description, isRetired: is_retired })),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
