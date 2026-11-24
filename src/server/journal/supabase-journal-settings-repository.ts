import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import { PROOFREAD_MODES, type ProofreadMode } from "./entry";
import type { JournalSettingsRepository } from "./ports";

// Expects a client signed in as the user, so row-level security applies.
export function createSupabaseJournalSettingsRepository(supabase: SupabaseClient<Database>): JournalSettingsRepository {
  return {
    async get() {
      const { data, error } = await supabase.from("journal_settings").select("proofread_mode").maybeSingle();
      if (error) throw new Error(`Could not load journal settings: ${error.message}`);
      if (!data || !PROOFREAD_MODES.includes(data.proofread_mode as ProofreadMode)) return null;
      return { proofreadMode: data.proofread_mode as ProofreadMode };
    },

    async save({ proofreadMode }) {
      const { error } = await supabase
        .from("journal_settings")
        .upsert({ proofread_mode: proofreadMode, updated_at: new Date().toISOString() }, { onConflict: "owner_id" });
      if (error) throw new Error(`Could not save journal settings: ${error.message}`);
    },
  };
}
