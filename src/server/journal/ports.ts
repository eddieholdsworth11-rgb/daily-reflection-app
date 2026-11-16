// What the journal needs from the outside world. Real versions are wired in
// src/server/composition.ts; tests pass fakes.
import type { Entry, EntryInput } from "./entry";

export interface Clock {
  now(): Date;
}

// Acts as the signed-in user: row-level security limits it to their own Entries.
export interface EntryRepository {
  findByDate(date: string): Promise<Entry | null>;
  upsert(input: EntryInput): Promise<Entry>;
}

// Real implementations arrive with the AI provider (ticket 10) and voice entry (ticket 13).
export interface AiPipeline {
  cleanup(rawText: string): Promise<string>;
  proposeTags(rawText: string, tagList: string[]): Promise<string[]>;
}

export interface Transcriber {
  transcribe(audio: Blob): Promise<string>;
}
