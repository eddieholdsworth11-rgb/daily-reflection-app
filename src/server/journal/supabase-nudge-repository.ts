import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import { DEFAULT_NUDGE_SETTINGS } from "./nudge";
import type { NudgeAccount, NudgeRepository } from "./ports";

const UNIQUE_VIOLATION = "23505";

// Expects the secret-key client, which skips row-level security, so every query names its owner.
// Only the scheduled sender uses this.
export function createSupabaseNudgeRepository(supabase: SupabaseClient<Database>): NudgeRepository {
  return {
    async accounts() {
      const { data: devices, error } = await supabase
        .from("push_subscriptions")
        .select("id, owner_id, endpoint, p256dh, auth, timezone, updated_at");
      if (error) throw new Error(`Could not load devices: ${error.message}`);

      const byOwner = Map.groupBy(devices, (device) => device.owner_id);
      const accounts: NudgeAccount[] = [];
      for (const [ownerId, ownDevices] of byOwner) {
        const [{ data: settings }, { data: latestEntry }] = await Promise.all([
          supabase.from("nudge_settings").select("reminder_time, repeat_nudges").eq("owner_id", ownerId).maybeSingle(),
          supabase
            .from("entries")
            .select("timezone, updated_at")
            .eq("owner_id", ownerId)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);
        const latestDevice = ownDevices.toSorted((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
        const timezone =
          latestEntry && new Date(latestEntry.updated_at) > new Date(latestDevice.updated_at) ? latestEntry.timezone : latestDevice.timezone;
        accounts.push({
          ownerId,
          timezone,
          settings: settings
            ? { reminderTime: settings.reminder_time.slice(0, 5), repeatNudges: settings.repeat_nudges }
            : DEFAULT_NUDGE_SETTINGS,
          devices: ownDevices.map(({ id, endpoint, p256dh, auth }) => ({ id, endpoint, p256dh, auth })),
        });
      }
      return accounts;
    },

    async hasEntryOn(ownerId, date) {
      const { count, error } = await supabase
        .from("entries")
        .select("id", { count: "exact", head: true })
        .eq("owner_id", ownerId)
        .eq("entry_date", date);
      if (error) throw new Error(`Could not check for an Entry: ${error.message}`);
      return (count ?? 0) > 0;
    },

    async sentSlots(ownerId, date) {
      const { data, error } = await supabase.from("nudges_sent").select("slot").eq("owner_id", ownerId).eq("nudge_date", date);
      if (error) throw new Error(`Could not load sent nudges: ${error.message}`);
      return data.map(({ slot }) => slot.slice(0, 5));
    },

    async recordSent(ownerId, date, slot) {
      const { error } = await supabase.from("nudges_sent").insert({ owner_id: ownerId, nudge_date: date, slot });
      if (error?.code === UNIQUE_VIOLATION) return false;
      if (error) throw new Error(`Could not record a sent nudge: ${error.message}`);
      return true;
    },

    async removeDevice(id) {
      const { error } = await supabase.from("push_subscriptions").delete().eq("id", id);
      if (error) throw new Error(`Could not remove a device: ${error.message}`);
    },
  };
}
