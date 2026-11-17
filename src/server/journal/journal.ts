import { addDays, assertDate, datesNewestFirst, localDate } from "./day";
import { JournalError, SCORE_NAMES, validateEntryInput, type Entry, type EntryInput } from "./entry";
import type { Clock, EntryRepository } from "./ports";

export type Day = {
  date: string;
  timezone: string;
  entry: Entry | null;
  editable: boolean;
};

export type DayRange = { from: string; to: string };

// A Day in the history list; entry is null for a gap.
export type ListedDay = { date: string; entry: Entry | null };

export type DayList = {
  days: ListedDay[];
  // Whether any Entry exists before the range, so the list can offer to go further back.
  hasEarlier: boolean;
};

const MAX_LISTED_DAYS = 366;

export type JournalDeps = {
  entries: EntryRepository;
  clock: Clock;
};

// The single server interface from docs/SPEC.md. Screens and tests both go through it.
export function createJournal({ entries, clock }: JournalDeps) {
  function today(timezone: string) {
    return localDate(clock.now(), timezone);
  }

  return {
    today,

    async getDay(date: string, timezone: string): Promise<Day> {
      assertDate(date);
      const editable = date === today(timezone);
      return { date, timezone, entry: await entries.findByDate(date), editable };
    },

    // Days from newest to oldest, never past today. Without search, missing Days come back as
    // gaps; with search, only Days whose Entry contains every word are returned.
    async listDays(range: DayRange, timezone: string, searchText = ""): Promise<DayList> {
      assertDate(range.from);
      assertDate(range.to);
      const to = range.to < today(timezone) ? range.to : today(timezone);
      if (range.from > to) return { days: [], hasEarlier: await entries.hasEntryBefore(range.from) };

      const words = searchText.trim().split(/\s+/).filter(Boolean);
      const found = await entries.listBetween(range.from, to, words);
      const hasEarlier = await entries.hasEntryBefore(range.from);
      if (words.length) return { days: found.map((entry) => ({ date: entry.date, entry })), hasEarlier };

      if (to > addDays(range.from, MAX_LISTED_DAYS - 1)) {
        throw new JournalError("invalid_range", `List at most ${MAX_LISTED_DAYS} Days at a time.`);
      }
      const byDate = new Map(found.map((entry) => [entry.date, entry]));
      return {
        days: datesNewestFirst(range.from, to).map((date) => ({ date, entry: byDate.get(date) ?? null })),
        hasEarlier,
      };
    },

    // Creates the Day's Entry, or updates the version the caller last saw.
    async saveEntry(input: EntryInput): Promise<Entry> {
      assertDate(input.date);
      validateEntryInput(input);
      if (input.date !== today(input.timezone)) {
        throw new JournalError("day_not_editable", "This Day has ended, so its Entry is read-only.");
      }
      const saved = input.expectedUpdatedAt
        ? await entries.update(input, input.expectedUpdatedAt)
        : await entries.create(input);
      if (saved) return saved;

      // A retried save that already went through, e.g. after the signal dropped mid-request.
      const current = await entries.findByDate(input.date);
      if (current && sameContent(current, input)) return current;
      throw new JournalError("entry_changed", "This Entry was changed on another device since you opened it.");
    },
  };
}

export type Journal = ReturnType<typeof createJournal>;

function sameContent(entry: Entry, input: EntryInput) {
  return (
    entry.rawText === input.rawText &&
    entry.timezone === input.timezone &&
    SCORE_NAMES.every((name) => entry.scores[name] === input.scores[name])
  );
}
