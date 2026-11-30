import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import type { Tag } from "./entry";
import type { TagRepository } from "./ports";

const UNIQUE_VIOLATION = "23505";
const TAG_FIELDS = "id, name, description, is_retired";

type TagRow = Pick<Database["public"]["Tables"]["tags"]["Row"], "id" | "name" | "description" | "is_retired">;

function toTag({ id, name, description, is_retired }: TagRow): Tag {
  return { id, name, description, isRetired: is_retired };
}

// Expects a client signed in as the user, so row-level security applies.
export function createSupabaseTagRepository(supabase: SupabaseClient<Database>): TagRepository {
  return {
    async list() {
      const { data, error } = await supabase
        .from("tags")
        .select(TAG_FIELDS)
        .order("position")
        .order("created_at");
      if (error) throw new Error(`Could not load Tags: ${error.message}`);
      return data.map(toTag);
    },

    async add(name) {
      const { data: last } = await supabase
        .from("tags")
        .select("position")
        .order("position", { ascending: false })
        .limit(1)
        .maybeSingle();
      const { data, error } = await supabase
        .from("tags")
        .insert({ name, position: (last?.position ?? 0) + 1 })
        .select(TAG_FIELDS)
        .single();
      if (error?.code === UNIQUE_VIOLATION) return null;
      if (error) throw new Error(`Could not add the Tag: ${error.message}`);
      return toTag(data);
    },

    async update(id, { name, description }) {
      const { data, error } = await supabase
        .from("tags")
        .update({ name, description })
        .eq("id", id)
        .select(TAG_FIELDS)
        .single();
      if (error?.code === UNIQUE_VIOLATION) return null;
      if (error) throw new Error(`Could not change the Tag: ${error.message}`);
      return toTag(data);
    },

    async setRetired(id, isRetired) {
      const { error } = await supabase.from("tags").update({ is_retired: isRetired }).eq("id", id);
      if (error) throw new Error(`Could not update the Tag: ${error.message}`);
    },
  };
}
