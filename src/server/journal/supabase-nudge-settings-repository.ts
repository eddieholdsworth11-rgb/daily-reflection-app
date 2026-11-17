import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import type { NudgeSettingsRepository } from "./ports";

// Expects a client signed in as the user, so row-level security applies.
export function createSupabaseNudgeSettingsRepository(supabase: SupabaseClient<Database>): NudgeSettingsRepository {
  return {
    async get() {
      const { data, error } = await supabase.from("nudge_settings").select("reminder_time, repeat_nudges").maybeSingle();
      if (error) throw new Error(`Could not load reminder settings: ${error.message}`);
      // The database keeps seconds ("21:00:00"); the app works in minutes.
      return data && { reminderTime: data.reminder_time.slice(0, 5), repeatNudges: data.repeat_nudges };
    },

    async save({ reminderTime, repeatNudges }) {
      const { error } = await supabase
        .from("nudge_settings")
        .upsert({ reminder_time: reminderTime, repeat_nudges: repeatNudges, updated_at: new Date().toISOString() }, { onConflict: "owner_id" });
      if (error) throw new Error(`Could not save reminder settings: ${error.message}`);
    },

    async addDevice({ endpoint, p256dh, auth }, timezone) {
      const { error } = await supabase
        .from("push_subscriptions")
        .upsert({ endpoint, p256dh, auth, timezone, updated_at: new Date().toISOString() }, { onConflict: "owner_id,endpoint" });
      if (error) throw new Error(`Could not register this device: ${error.message}`);
    },

    async removeDevice(endpoint) {
      const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
      if (error) throw new Error(`Could not remove this device: ${error.message}`);
    },

    async devices() {
      const { data, error } = await supabase.from("push_subscriptions").select("endpoint, p256dh, auth");
      if (error) throw new Error(`Could not load devices: ${error.message}`);
      return data;
    },
  };
}
