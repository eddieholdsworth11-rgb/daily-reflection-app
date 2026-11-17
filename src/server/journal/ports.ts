// What the journal needs from the outside world. Real versions are wired in
// src/server/composition.ts; tests pass fakes.
import type { Entry, EntryInput } from "./entry";

export interface Clock {
  now(): Date;
}

// Acts as the signed-in user: row-level security limits it to their own Entries.
// create and update return null when another save got there first.
export interface EntryRepository {
  findByDate(date: string): Promise<Entry | null>;
  create(input: EntryInput, options: { isLate: boolean }): Promise<Entry | null>;
  update(input: EntryInput, expectedUpdatedAt: string): Promise<Entry | null>;
  // Newest first. Every word must appear in the Raw text, ignoring case.
  listBetween(from: string, to: string, words: string[]): Promise<Entry[]>;
  hasEntryBefore(date: string): Promise<boolean>;
}

// Real implementations arrive with the AI provider (ticket 10) and voice entry (ticket 13).
export interface AiPipeline {
  cleanup(rawText: string): Promise<string>;
  proposeTags(rawText: string, tagList: string[]): Promise<string[]>;
}

export interface Transcriber {
  transcribe(audio: Blob): Promise<string>;
}
