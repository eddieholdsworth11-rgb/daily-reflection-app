"use server";

import { refresh } from "next/cache";
import { journalForRequest, sendTestNudge } from "@/server/composition";
import { JournalError, type ProofreadMode } from "@/server/journal/entry";

export type TagFormState = { error?: string };

async function run(change: () => Promise<unknown>): Promise<TagFormState> {
  try {
    await change();
    refresh();
    return {};
  } catch (error) {
    if (error instanceof JournalError) return { error: error.message };
    console.error("Changing a setting failed:", error instanceof Error ? error.message : error);
    return { error: "Could not save that. Try again in a moment." };
  }
}

export async function addTag(_prev: TagFormState, formData: FormData) {
  const journal = await journalForRequest();
  return run(() => journal.addTag(String(formData.get("name") ?? "")));
}

export async function saveTag(_prev: TagFormState, formData: FormData) {
  const journal = await journalForRequest();
  const changes = { name: String(formData.get("name") ?? ""), description: String(formData.get("description") ?? "") };
  return run(() => journal.updateTag(String(formData.get("id")), changes));
}

export async function setTagRetired(_prev: TagFormState, formData: FormData) {
  const journal = await journalForRequest();
  const id = String(formData.get("id"));
  return run(() => (formData.get("retire") === "true" ? journal.retireTag(id) : journal.restoreTag(id)));
}

export type ReminderFormState = { error?: string; saved?: boolean };

export async function saveReminderSettings(_prev: ReminderFormState, formData: FormData): Promise<ReminderFormState> {
  const journal = await journalForRequest();
  const settings = { reminderTime: String(formData.get("reminderTime") ?? ""), repeatNudges: formData.get("repeatNudges") === "on" };
  const result = await run(() => journal.saveNudgeSettings(settings));
  return result.error ? { error: result.error } : { saved: true };
}

export type DeviceDetails = { endpoint: string; p256dh: string; auth: string; timezone: string };

// Called by this device after the browser grants notifications, and again on each visit so
// the device's timezone stays current.
export async function registerDevice({ endpoint, p256dh, auth, timezone }: DeviceDetails) {
  const journal = await journalForRequest();
  await journal.registerDevice({ endpoint, p256dh, auth }, timezone);
}

export async function forgetDevice(endpoint: string) {
  const journal = await journalForRequest();
  await journal.forgetDevice(endpoint);
}

export async function sendTestReminder() {
  return sendTestNudge();
}

export type TidyUpFormState = { error?: string; saved?: boolean };

export async function saveTidyUpSettings(_prev: TidyUpFormState, formData: FormData): Promise<TidyUpFormState> {
  const journal = await journalForRequest();
  const proofreadMode = String(formData.get("proofreadMode") ?? "") as ProofreadMode;
  const result = await run(() => journal.saveJournalSettings({ proofreadMode }));
  return result.error ? { error: result.error } : { saved: true };
}
