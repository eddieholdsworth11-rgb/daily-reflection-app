import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import type { TagRepository } from "./ports";

const UNIQUE_VIOLATION = "23505";

// Expects a client signed in as the user, so row-level security applies.
export function createSupabaseTagRepository(supabase: SupabaseClient<Database>): TagRepository {
  return {
    async list() {
      const { data, error } = await supabase
        .from("tags")
        .select("id, name, is_retired")
        .order("position")
        .order("created_at");
      if (error) throw new Error(`Could not load Tags: ${error.message}`);
      return data.map(({ id, name, is_retired }) => ({ id, name, isRetired: is_retired }));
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
        .select("id, name, is_retired")
        .single();
      if (error?.code === UNIQUE_VIOLATION) return null;
      if (error) throw new Error(`Could not add the Tag: ${error.message}`);
      return { id: data.id, name: data.name, isRetired: data.is_retired };
    },

    async rename(id, name) {
      const { data, error } = await supabase
        .from("tags")
        .update({ name })
        .eq("id", id)
        .select("id, name, is_retired")
        .single();
      if (error?.code === UNIQUE_VIOLATION) return null;
      if (error) throw new Error(`Could not rename the Tag: ${error.message}`);
      return { id: data.id, name: data.name, isRetired: data.is_retired };
    },

    async setRetired(id, isRetired) {
      const { error } = await supabase.from("tags").update({ is_retired: isRetired }).eq("id", id);
      if (error) throw new Error(`Could not update the Tag: ${error.message}`);
    },
  };
}
