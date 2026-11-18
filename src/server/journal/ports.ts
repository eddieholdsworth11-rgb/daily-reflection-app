// What the journal needs from the outside world. Real versions are wired in
// src/server/composition.ts; tests pass fakes.
import type { Entry, EntryInput, Tag } from "./entry";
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

// Real implementations arrive with the AI provider (ticket 10) and voice entry (ticket 13).
export interface AiPipeline {
  cleanup(rawText: string): Promise<string>;
  proposeTags(rawText: string, tagList: string[]): Promise<string[]>;
}

export interface Transcriber {
  transcribe(audio: Blob): Promise<string>;
}
