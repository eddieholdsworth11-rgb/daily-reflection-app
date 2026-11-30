import { journalToCsv } from "./csv";
import { addDays, assertDate, assertTimezone, datesNewestFirst, isInBackfillWindow, localDate } from "./day";
import {
  DEFAULT_JOURNAL_SETTINGS,
  JournalError,
  normaliseTagDescription,
  normaliseTagName,
  PROOFREAD_MODES,
  SCORE_NAMES,
  validateEntryInput,
  type Entry,
  type EntryInput,
  type JournalSettings,
  type ScoredDay,
  type Tag,
} from "./entry";
import { DEFAULT_NUDGE_SETTINGS, isReminderTime, type NudgeSettings } from "./nudge";
import type {
  AiPipeline,
  Clock,
  EntryRepository,
  JournalSettingsRepository,
  NudgeSettingsRepository,
  PushDevice,
  TagRepository,
  Transcriber,
} from "./ports";
import { looksLikeProofread } from "./proofread-check";
import { MAX_RECORDING_BYTES, withoutFillers } from "./speech";
import { streakFrom, type Streak } from "./streak";

export type Day = {
  date: string;
  timezone: string;
  entry: Entry | null;
  // Today's Entry, until local midnight.
  editable: boolean;
  // A missed Day up to three back, which can get one late Entry.
  backfillable: boolean;
};

export type DayRange = { from: string; to: string };

// A Day in the history list; entry is null for a gap.
export type ListedDay = { date: string; entry: Entry | null; backfillable: boolean };

export type DayList = {
  days: ListedDay[];
  // Whether any Entry exists before the range, so the list can offer to go further back.
  hasEarlier: boolean;
  // The earliest Entry in the whole journal, so a calendar can grey out the Days before it.
  firstEntryDate: string | null;
};

const MAX_LISTED_DAYS = 366;

// The Days a Scores chart covers, never past today, and the Scores of the Entries among them.
// hasEarlier says whether any Entry comes before `from`, so the chart can offer to go back.
export type ScoreSeries = { from: string; to: string; days: ScoredDay[]; hasEarlier: boolean };

export type JournalDeps = {
  entries: EntryRepository;
  tags: TagRepository;
  nudgeSettings: NudgeSettingsRepository;
  journalSettings: JournalSettingsRepository;
  // Null when no AI provider is configured, so Tidy up and Tag suggestions are unavailable.
  ai: AiPipeline | null;
  // Null when no speech-to-text provider is configured, so voice Entries are unavailable.
  transcriber: Transcriber | null;
  clock: Clock;
};

// The single server interface from docs/SPEC.md. Screens and tests both go through it.
export function createJournal({ entries, tags, nudgeSettings, journalSettings, ai, transcriber, clock }: JournalDeps) {
  function today(timezone: string) {
    return localDate(clock.now(), timezone);
  }

  return {
    today,

    async getDay(date: string, timezone: string): Promise<Day> {
      assertDate(date);
      const now = today(timezone);
      const entry = await entries.findByDate(date);
      return { date, timezone, entry, editable: date === now, backfillable: !entry && isInBackfillWindow(date, now) };
    },

    // Days from newest to oldest, never past today. Without search, missing Days come back as
    // gaps; with search, only Days whose Entry contains every word are returned.
    async listDays(range: DayRange, timezone: string, searchText = ""): Promise<DayList> {
      assertDate(range.from);
      assertDate(range.to);
      const to = range.to < today(timezone) ? range.to : today(timezone);
      const firstEntryDate = await entries.firstEntryDate();
      const hasEarlier = firstEntryDate !== null && firstEntryDate < range.from;
      if (range.from > to) return { days: [], hasEarlier, firstEntryDate };

      const words = searchText.trim().split(/\s+/).filter(Boolean);
      const found = await entries.listBetween(range.from, to, words);
      if (words.length) {
        return { days: found.map((entry) => ({ date: entry.date, entry, backfillable: false })), hasEarlier, firstEntryDate };
      }

      if (to > addDays(range.from, MAX_LISTED_DAYS - 1)) {
        throw new JournalError("invalid_range", `List at most ${MAX_LISTED_DAYS} Days at a time.`);
      }
      const byDate = new Map(found.map((entry) => [entry.date, entry]));
      return {
        days: datesNewestFirst(range.from, to).map((date) => {
          const entry = byDate.get(date) ?? null;
          return { date, entry, backfillable: !entry && isInBackfillWindow(date, today(timezone)) };
        }),
        hasEarlier,
        firstEntryDate,
      };
    },

    // Creates the Day's Entry, or updates the version the caller last saw.
    // A missed Day up to three back can be given one Entry, marked late.
    async saveEntry(input: EntryInput): Promise<Entry> {
      assertDate(input.date);
      validateEntryInput(input);
      const now = today(input.timezone);
      const isToday = input.date === now;
      const isBackfill = !isToday && isInBackfillWindow(input.date, now) && !input.expectedUpdatedAt;
      if (!isToday && !isBackfill) {
        throw new JournalError("day_not_editable", "This Day has ended, so its Entry is read-only.");
      }
      const activeTagIds = await chosenActiveTags(input.tagIds);

      const saved = input.expectedUpdatedAt
        ? await entries.update(input, input.expectedUpdatedAt)
        : await entries.create(input, { isLate: isBackfill });
      if (saved) {
        const keptRetired = saved.tags.filter((tag) => tag.isRetired).map((tag) => tag.id);
        await entries.setTags(saved.id, [...activeTagIds, ...keptRetired], input.proposedTagIds ?? []);
        return (await entries.findByDate(input.date))!;
      }

      // A retried save that already went through, e.g. after the signal dropped mid-request.
      const current = await entries.findByDate(input.date);
      if (current && sameContent(current, input, activeTagIds)) return current;
      if (isBackfill) throw new JournalError("day_not_editable", "This Day already has an Entry, so it cannot be backfilled.");
      throw new JournalError("entry_changed", "This Entry was changed on another device since you opened it.");
    },

    // Scores over a range for the chart, or over the whole journal ("all": from the first Entry
    // to today). Days with no Entry are simply missing, so the chart can show them as gaps.
    async scoreSeries(range: DayRange | "all", timezone: string): Promise<ScoreSeries> {
      const now = today(timezone);
      const firstEntryDate = await entries.firstEntryDate();
      const from = range === "all" ? (firstEntryDate ?? now) : range.from;
      const to = range === "all" || range.to > now ? now : range.to;
      assertDate(from);
      assertDate(to);
      const hasEarlier = firstEntryDate !== null && firstEntryDate < from;
      return { from, to, hasEarlier, days: from > to ? [] : await entries.scoresBetween(from, to) };
    },

    // Days in a row with an Entry. Late Entries count, so a Backfill can save a streak.
    async streak(timezone: string): Promise<Streak> {
      return streakFrom(await entries.entryDates(), today(timezone));
    },

    // Whether an AI provider is configured, for Tidy up and Tag suggestions.
    aiAvailable(): boolean {
      return ai !== null;
    },

    // Tidy up: on request, proofreads the Entry's Raw text into its Journal version. The Raw text
    // is never changed, so this works on any Entry, including ended Days.
    async tidyUp(date: string): Promise<Entry> {
      assertDate(date);
      if (!ai) throw new JournalError("tidy_up_unavailable", "Tidy up isn't set up yet.");
      const entry = await entries.findByDate(date);
      if (!entry) throw new JournalError("no_entry", "Save the Entry first, then tidy it up.");
      if (entry.rawText.trim() === "") throw new JournalError("nothing_to_tidy", "There are no words to tidy up.");

      const { proofreadMode } = (await journalSettings.get()) ?? DEFAULT_JOURNAL_SETTINGS;
      let journalVersion: string;
      try {
        journalVersion = (await ai.cleanup(entry.rawText, proofreadMode)).trim();
      } catch (error) {
        // Never log the Entry itself, only what went wrong.
        console.error("Tidy up failed:", error instanceof Error ? error.message : error);
        throw new JournalError("tidy_up_failed", "Couldn't tidy up right now. Your words are saved; try again in a moment.");
      }
      // A proofread keeps the words. Anything that looks summarised or rewritten is thrown away.
      if (!looksLikeProofread(entry.rawText, journalVersion)) {
        throw new JournalError("tidy_up_failed", "The tidied version changed too much, so it wasn't kept. Your words are unchanged.");
      }
      if (!(await entries.setJournalVersion(date, entry.rawText, journalVersion))) {
        throw new JournalError("entry_changed", "This Entry was changed on another device. Load the latest version, then tidy up again.");
      }
      return (await entries.findByDate(date))!;
    },

    // Suggests active Tags for words that are not saved yet, so they can be offered on the Entry
    // screen before Save. Only ids from the user's own active Tags come back.
    async proposeTags(rawText: string): Promise<string[]> {
      if (!ai) throw new JournalError("tag_proposals_unavailable", "Tag suggestions aren't set up yet.");
      const words = rawText.trim();
      const active = (await tags.list()).filter((tag) => !tag.isRetired);
      if (!words || !active.length) return [];

      let proposed: string[];
      try {
        proposed = await ai.proposeTags(words, active.map(({ id, name, description }) => ({ id, name, description })));
      } catch (error) {
        // Never log the Entry itself, only what went wrong.
        console.error("Tag suggestions failed:", error instanceof Error ? error.message : error);
        throw new JournalError("tag_proposals_failed", "Couldn't suggest Tags right now. You can still choose them yourself.");
      }
      const activeIds = new Set(active.map((tag) => tag.id));
      return [...new Set(proposed)].filter((id) => activeIds.has(id));
    },

    voiceAvailable(): boolean {
      return transcriber !== null;
    },

    // Turns a recording into words for the text box, without the speech fillers. Nothing is
    // saved: the words join the Entry only when Eddie saves, and the audio is never stored.
    async transcribe(audio: Blob): Promise<string> {
      if (!transcriber) throw new JournalError("voice_unavailable", "Voice Entries aren't set up yet. Type instead.");
      if (!audio.type.startsWith("audio/") || audio.size === 0) {
        throw new JournalError("invalid_recording", "That recording didn't come through. Try again, or type instead.");
      }
      if (audio.size > MAX_RECORDING_BYTES) {
        throw new JournalError("recording_too_long", "That recording is too long. Keep each one under ten minutes.");
      }

      let transcript: string;
      try {
        transcript = await transcriber.transcribe(audio);
      } catch (error) {
        // Never log what was said, only what went wrong.
        console.error("Transcription failed:", error instanceof Error ? error.message : error);
        throw new JournalError("transcription_failed", "Couldn't turn that into words right now. Try again in a moment, or type instead.");
      }
      const words = withoutFillers(transcript);
      if (!words) throw new JournalError("nothing_heard", "No words came through. Try again closer to the microphone.");
      return words;
    },

    async journalSettings(): Promise<JournalSettings> {
      return (await journalSettings.get()) ?? DEFAULT_JOURNAL_SETTINGS;
    },

    async saveJournalSettings(settings: JournalSettings) {
      if (!PROOFREAD_MODES.includes(settings.proofreadMode)) {
        throw new JournalError("invalid_setting", "Choose how much Tidy up may change.");
      }
      await journalSettings.save(settings);
    },

    // The whole journal as CSV: one row per Entry, one 0/1 column per Tag.
    async exportCsv(): Promise<string> {
      const [allEntries, allTags] = await Promise.all([entries.listAll(), tags.list()]);
      return journalToCsv(allEntries, allTags);
    },

    // Active Tags first (the chips on the Entry screen), then retired ones.
    async listTags(): Promise<Tag[]> {
      const all = await tags.list();
      return [...all.filter((tag) => !tag.isRetired), ...all.filter((tag) => tag.isRetired)];
    },

    async addTag(name: string): Promise<Tag> {
      const added = await tags.add(normaliseTagName(name));
      if (!added) throw new JournalError("tag_exists", "You already have a Tag with that name.");
      return added;
    },

    // Renames a Tag and sets what counts as it. Past Entries follow the new name.
    async updateTag(id: string, changes: { name: string; description: string }): Promise<Tag> {
      const updated = await tags.update(id, {
        name: normaliseTagName(changes.name),
        description: normaliseTagDescription(changes.description),
      });
      if (!updated) throw new JournalError("tag_exists", "You already have a Tag with that name.");
      return updated;
    },

    // Retired Tags stop appearing as chips but stay on the Entries that have them.
    async retireTag(id: string) {
      await tags.setRetired(id, true);
    },

    async restoreTag(id: string) {
      await tags.setRetired(id, false);
    },

    async nudgeSettings(): Promise<NudgeSettings> {
      return (await nudgeSettings.get()) ?? DEFAULT_NUDGE_SETTINGS;
    },

    async saveNudgeSettings(settings: NudgeSettings) {
      if (!isReminderTime(settings.reminderTime)) {
        throw new JournalError("invalid_reminder_time", "Choose a reminder time, such as 21:00.");
      }
      await nudgeSettings.save(settings);
    },

    // A device that allowed notifications. Its timezone also decides when nudges arrive.
    async registerDevice(device: PushDevice, timezone: string) {
      assertTimezone(timezone);
      if (!device.endpoint.startsWith("https://") || !device.p256dh || !device.auth) {
        throw new JournalError("invalid_device", "This device's notification details are incomplete.");
      }
      await nudgeSettings.addDevice(device, timezone);
    },

    async forgetDevice(endpoint: string) {
      await nudgeSettings.removeDevice(endpoint);
    },

    async devices(): Promise<PushDevice[]> {
      return nudgeSettings.devices();
    },
  };

  // Unknown Tag ids are refused. Retired ones are ignored, as they are never newly added.
  async function chosenActiveTags(tagIds: string[]) {
    const all = await tags.list();
    const known = new Map(all.map((tag) => [tag.id, tag]));
    if (tagIds.some((id) => !known.has(id))) throw new JournalError("invalid_tag", "That Tag does not exist.");
    return [...new Set(tagIds)].filter((id) => !known.get(id)!.isRetired);
  }
}

export type Journal = ReturnType<typeof createJournal>;

function sameContent(entry: Entry, input: EntryInput, activeTagIds: string[]) {
  const entryActiveTags = entry.tags.filter((tag) => !tag.isRetired).map((tag) => tag.id);
  return (
    entry.rawText === input.rawText &&
    entry.timezone === input.timezone &&
    SCORE_NAMES.every((name) => entry.scores[name] === input.scores[name]) &&
    entryActiveTags.length === activeTagIds.length &&
    activeTagIds.every((id) => entryActiveTags.includes(id))
  );
}
