"use server";

import { refresh } from "next/cache";
import { journalForRequest } from "@/server/composition";
import { JournalError } from "@/server/journal/entry";

export type TagFormState = { error?: string };

async function run(change: () => Promise<unknown>): Promise<TagFormState> {
  try {
    await change();
    refresh();
    return {};
  } catch (error) {
    if (error instanceof JournalError) return { error: error.message };
    console.error("Changing a Tag failed:", error instanceof Error ? error.message : error);
    return { error: "Could not change the Tag. Try again in a moment." };
  }
}

export async function addTag(_prev: TagFormState, formData: FormData) {
  const journal = await journalForRequest();
  return run(() => journal.addTag(String(formData.get("name") ?? "")));
}

export async function renameTag(_prev: TagFormState, formData: FormData) {
  const journal = await journalForRequest();
  return run(() => journal.renameTag(String(formData.get("id")), String(formData.get("name") ?? "")));
}

export async function setTagRetired(_prev: TagFormState, formData: FormData) {
  const journal = await journalForRequest();
  const id = String(formData.get("id"));
  return run(() => (formData.get("retire") === "true" ? journal.retireTag(id) : journal.restoreTag(id)));
}
