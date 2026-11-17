import { journalToCsv } from "./csv";
import { addDays, assertDate, assertTimezone, datesNewestFirst, isInBackfillWindow, localDate } from "./day";
import { JournalError, normaliseTagName, SCORE_NAMES, validateEntryInput, type Entry, type EntryInput, type Tag } from "./entry";
import { DEFAULT_NUDGE_SETTINGS, isReminderTime, type NudgeSettings } from "./nudge";
import type { Clock, EntryRepository, NudgeSettingsRepository, PushDevice, TagRepository } from "./ports";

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

export type JournalDeps = {
  entries: EntryRepository;
  tags: TagRepository;
  nudgeSettings: NudgeSettingsRepository;
  clock: Clock;
};

// The single server interface from docs/SPEC.md. Screens and tests both go through it.
export function createJournal({ entries, tags, nudgeSettings, clock }: JournalDeps) {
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
        await entries.setTags(saved.id, [...activeTagIds, ...keptRetired]);
        return (await entries.findByDate(input.date))!;
      }

      // A retried save that already went through, e.g. after the signal dropped mid-request.
      const current = await entries.findByDate(input.date);
      if (current && sameContent(current, input, activeTagIds)) return current;
      if (isBackfill) throw new JournalError("day_not_editable", "This Day already has an Entry, so it cannot be backfilled.");
      throw new JournalError("entry_changed", "This Entry was changed on another device since you opened it.");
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

    async renameTag(id: string, name: string): Promise<Tag> {
      const renamed = await tags.rename(id, normaliseTagName(name));
      if (!renamed) throw new JournalError("tag_exists", "You already have a Tag with that name.");
      return renamed;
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
