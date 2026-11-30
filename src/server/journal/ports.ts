// What the journal needs from the outside world. Real versions are wired in
// src/server/composition.ts; tests pass fakes.
import type { Entry, EntryInput, JournalSettings, ProofreadMode, ScoredDay, Tag } from "./entry";
import type { NudgeSettings } from "./nudge";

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
  // Makes the Entry's Tags exactly these. Newly added ones are recorded as proposed and
  // confirmed when they are in proposedTagIds, otherwise as added manually.
  setTags(entryId: string, tagIds: string[], proposedTagIds: string[]): Promise<void>;
  // The date of every Entry, oldest first. Used for the streak.
  entryDates(): Promise<string[]>;
  // The Scores of every Entry from `from` to `to`, oldest first, without their words.
  scoresBetween(from: string, to: string): Promise<ScoredDay[]>;
  // Stores the Journal version made from fromRawText. False when the Raw text has
  // changed since, so the tidied words no longer match.
  setJournalVersion(date: string, fromRawText: string, journalVersion: string): Promise<boolean>;
}

// The signed-in user's own settings for the journal, under row-level security.
export interface JournalSettingsRepository {
  get(): Promise<JournalSettings | null>;
  save(settings: JournalSettings): Promise<void>;
}

// add and update return null when another Tag already has that name.
export interface TagRepository {
  list(): Promise<Tag[]>;
  add(name: string): Promise<Tag | null>;
  update(id: string, changes: { name: string; description: string }): Promise<Tag | null>;
  setRetired(id: string, isRetired: boolean): Promise<void>;
}

// A device that allowed notifications, as the browser's push service described it.
export type PushDevice = { endpoint: string; p256dh: string; auth: string };

// The signed-in user's own reminder settings and devices, under row-level security.
export interface NudgeSettingsRepository {
  get(): Promise<NudgeSettings | null>;
  save(settings: NudgeSettings): Promise<void>;
  addDevice(device: PushDevice, timezone: string): Promise<void>;
  removeDevice(endpoint: string): Promise<void>;
  devices(): Promise<PushDevice[]>;
}

// Used only by the scheduled sender, which acts for every user with the secret key.
export type NudgeAccount = {
  ownerId: string;
  settings: NudgeSettings;
  // The timezone of the most recent Entry or device registration.
  timezone: string;
  devices: (PushDevice & { id: string })[];
};

export interface NudgeRepository {
  // Every user with at least one device.
  accounts(): Promise<NudgeAccount[]>;
  hasEntryOn(ownerId: string, date: string): Promise<boolean>;
  sentSlots(ownerId: string, date: string): Promise<string[]>;
  // False when another run already recorded it, so only one run sends each nudge.
  recordSent(ownerId: string, date: string, slot: string): Promise<boolean>;
  removeDevice(id: string): Promise<void>;
}

export type PushMessage = { title: string; body: string; url: string };

// "gone" means the device has unsubscribed or the app was removed, so stop sending to it.
export interface PushSender {
  send(device: PushDevice, message: PushMessage): Promise<"sent" | "gone">;
}

// What the AI is told about each active Tag when suggesting Tags.
export type TagToPropose = Pick<Tag, "id" | "name" | "description">;

// The proofread runs on Claude Haiku and Tag proposals on Claude Sonnet (src/server/ai/);
// tests use a fake.
export interface AiPipeline {
  // Returns the Journal version: the same words, proofread as the mode allows.
  cleanup(rawText: string, mode: ProofreadMode): Promise<string>;
  // Returns the ids of the Tags that apply to what the Entry says was done or had that Day.
  proposeTags(rawText: string, tags: TagToPropose[]): Promise<string[]>;
}

// Speech-to-text for voice Entries: Groq's Whisper (src/server/speech/); tests use a fake.
// The audio is only ever held in memory, for the one request.
export interface Transcriber {
  // Returns what was said, as Whisper wrote it.
  transcribe(audio: Blob): Promise<string>;
}
