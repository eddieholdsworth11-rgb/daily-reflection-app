"use server";

import { journalForRequest } from "@/server/composition";
import { JournalError, SCORE_NAMES, type JournalErrorCode, type Scores } from "@/server/journal/entry";

// tagIds are the active Tags on the Entry, matching the chips on screen.
export type SavedValues = { updatedAt: string; rawText: string; scores: Scores; tagIds: string[] };

export type SaveState =
  | { status: "idle" }
  | { status: "saved"; saved: SavedValues }
  | { status: "error"; code?: JournalErrorCode; message: string };

export async function saveTodayEntry(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const scores = Object.fromEntries(
    SCORE_NAMES.map((name) => {
      const value = String(formData.get(name) ?? "");
      return [name, value === "" ? null : Number(value)];
    }),
  ) as Scores;

  try {
    const journal = await journalForRequest();
    const entry = await journal.saveEntry({
      date: String(formData.get("date")),
      timezone: String(formData.get("timezone")),
      scores,
      // Browsers send textarea line breaks as \r\n; store them as typed.
      rawText: String(formData.get("rawText") ?? "").replaceAll("\r\n", "\n"),
      expectedUpdatedAt: String(formData.get("expectedUpdatedAt") ?? "") || null,
      tagIds: formData.getAll("tagIds").map(String),
    });
    const tagIds = entry.tags.filter((tag) => !tag.isRetired).map((tag) => tag.id);
    return { status: "saved", saved: { updatedAt: entry.updatedAt, rawText: entry.rawText, scores: entry.scores, tagIds } };
  } catch (error) {
    if (error instanceof JournalError) return { status: "error", code: error.code, message: error.message };
    // Never log the Entry itself, only what went wrong.
    console.error("Saving the Entry failed:", error instanceof Error ? error.message : error);
    return { status: "error", message: "Could not save. Try again in a moment." };
  }
}
