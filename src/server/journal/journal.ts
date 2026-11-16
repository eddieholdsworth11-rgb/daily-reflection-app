import { assertDate, localDate } from "./day";
import { JournalError, validateEntryInput, type Entry, type EntryInput } from "./entry";
import type { Clock, EntryRepository } from "./ports";

export type Day = {
  date: string;
  timezone: string;
  entry: Entry | null;
  editable: boolean;
};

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

    // Creates the Day's Entry, or updates it if one exists.
    async saveEntry(input: EntryInput): Promise<Entry> {
      assertDate(input.date);
      validateEntryInput(input);
      if (input.date !== today(input.timezone)) {
        throw new JournalError("day_not_editable", "Only today's Entry can be saved.");
      }
      return entries.upsert(input);
    },
  };
}

export type Journal = ReturnType<typeof createJournal>;
