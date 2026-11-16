"use server";

import { journalForRequest } from "@/server/composition";
import { JournalError, SCORE_NAMES, type JournalErrorCode, type Scores } from "@/server/journal/entry";

export type SavedValues = { updatedAt: string; rawText: string; scores: Scores };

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
    });
    return { status: "saved", saved: { updatedAt: entry.updatedAt, rawText: entry.rawText, scores: entry.scores } };
  } catch (error) {
    if (error instanceof JournalError) return { status: "error", code: error.code, message: error.message };
    // Never log the Entry itself, only what went wrong.
    console.error("Saving the Entry failed:", error instanceof Error ? error.message : error);
    return { status: "error", message: "Could not save. Try again in a moment." };
  }
}
