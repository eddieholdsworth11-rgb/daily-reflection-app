"use server";

import { journalForRequest } from "@/server/composition";
import { JournalError, SCORE_NAMES, type JournalErrorCode, type Scores } from "@/server/journal/entry";

// tagIds are the active Tags on the Entry, matching the chips on screen.
// journalVersion is the tidied-up text, null until Eddie taps Tidy up (and again after the words change).
export type SavedValues = { updatedAt: string; rawText: string; scores: Scores; tagIds: string[]; journalVersion: string | null };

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
      proposedTagIds: formData.getAll("proposedTagIds").map(String),
    });
    const tagIds = entry.tags.filter((tag) => !tag.isRetired).map((tag) => tag.id);
    return {
      status: "saved",
      saved: { updatedAt: entry.updatedAt, rawText: entry.rawText, scores: entry.scores, tagIds, journalVersion: entry.journalVersion },
    };
  } catch (error) {
    if (error instanceof JournalError) return { status: "error", code: error.code, message: error.message };
    // Never log the Entry itself, only what went wrong.
    console.error("Saving the Entry failed:", error instanceof Error ? error.message : error);
    return { status: "error", message: "Could not save. Try again in a moment." };
  }
}

// Tag suggestions for words that may not be saved yet. Any failure just means no suggestions.
export async function suggestTags(rawText: string): Promise<string[]> {
  try {
    const journal = await journalForRequest();
    return await journal.proposeTags(rawText);
  } catch (error) {
    // The journal has already logged what went wrong with the AI.
    if (!(error instanceof JournalError)) console.error("Tag suggestions failed:", error instanceof Error ? error.message : error);
    return [];
  }
}

export type TranscribeResult = { status: "transcribed"; words: string } | { status: "error"; message: string };

// Turns one recording into words for the text box. The audio lives only in this request's
// memory and is never stored or logged.
export async function transcribeRecording(form: FormData): Promise<TranscribeResult> {
  const audio = form.get("audio");
  if (!(audio instanceof Blob)) return { status: "error", message: "That recording didn't come through. Try again, or type instead." };
  try {
    const journal = await journalForRequest();
    return { status: "transcribed", words: await journal.transcribe(audio) };
  } catch (error) {
    if (error instanceof JournalError) return { status: "error", message: error.message };
    console.error("Transcription failed:", error instanceof Error ? error.message : error);
    return { status: "error", message: "Couldn't turn that into words right now. Try again in a moment, or type instead." };
  }
}

export type TidyUpResult = { status: "tidied"; journalVersion: string } | { status: "error"; message: string };

// Tidy up is opt-in: it runs only when Eddie taps the button, never on save.
export async function tidyUpEntry(date: string): Promise<TidyUpResult> {
  try {
    const journal = await journalForRequest();
    const entry = await journal.tidyUp(date);
    return { status: "tidied", journalVersion: entry.journalVersion ?? "" };
  } catch (error) {
    if (error instanceof JournalError) return { status: "error", message: error.message };
    console.error("Tidy up failed:", error instanceof Error ? error.message : error);
    return { status: "error", message: "Couldn't tidy up right now. Your words are saved; try again in a moment." };
  }
}
