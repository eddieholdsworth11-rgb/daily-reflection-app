// What the journal needs from the outside world. Real versions are wired in
// src/server/composition.ts; tests pass fakes.
import type { Entry, EntryInput, Tag } from "./entry";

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
  // The date of the user's earliest Entry, or null before their first.
  firstEntryDate(): Promise<string | null>;
  // Every Entry the user has, oldest first.
  listAll(): Promise<Entry[]>;
  // Makes the Entry's Tags exactly these, recording new ones as added manually.
  setTags(entryId: string, tagIds: string[]): Promise<void>;
}

// add and rename return null when another Tag already has that name.
export interface TagRepository {
  list(): Promise<Tag[]>;
  add(name: string): Promise<Tag | null>;
  rename(id: string, name: string): Promise<Tag | null>;
  setRetired(id: string, isRetired: boolean): Promise<void>;
}

// Real implementations arrive with the AI provider (ticket 10) and voice entry (ticket 13).
export interface AiPipeline {
  cleanup(rawText: string): Promise<string>;
  proposeTags(rawText: string, tagList: string[]): Promise<string[]>;
}

export interface Transcriber {
  transcribe(audio: Blob): Promise<string>;
}
