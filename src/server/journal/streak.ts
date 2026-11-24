import { addDays, BACKFILL_DAYS, isInBackfillWindow } from "./day";

export type Streak = {
  // Days in a row with an Entry, ending today, or yesterday while today is still open.
  current: number;
  // The longest run of Days in a row the journal has ever had.
  best: number;
  // Whether today has an Entry yet. A streak that ends yesterday is still alive until midnight.
  todayDone: boolean;
  // What the current streak would be if every missed Day still in the backfill window got a
  // late Entry. Equal to current when there is nothing to rescue.
  rescuable: number;
  // The missed Days that would rescue it, oldest first.
  rescueDates: string[];
};

// Late Entries count: Backfill exists so that one missed night never costs the streak.
export function streakFrom(entryDates: string[], today: string): Streak {
  const dates = new Set(entryDates.filter((date) => date <= today));
  const todayDone = dates.has(today);
  const end = todayDone ? today : addDays(today, -1);
  const current = runEndingAt(dates, end);

  // Missed Days that can still get a late Entry.
  const missed: string[] = [];
  for (let back = BACKFILL_DAYS; back >= 1; back -= 1) {
    const date = addDays(today, -back);
    if (!dates.has(date) && isInBackfillWindow(date, today)) missed.push(date);
  }
  // Walk back through real and fillable Days. A missed Day is only worth filling when an
  // Entry further back makes it join up, not when it just adds a late Day to the end.
  const filled = new Set([...dates, ...missed]);
  let rescuable = 0;
  let rescueDates: string[] = [];
  let pending: string[] = [];
  for (let date = end, length = 1; filled.has(date); date = addDays(date, -1), length += 1) {
    if (dates.has(date)) {
      rescuable = length;
      rescueDates = [...rescueDates, ...pending];
      pending = [];
    } else {
      pending.push(date);
    }
  }

  return {
    current,
    best: Math.max(current, longestRun([...dates].sort())),
    todayDone,
    rescuable: Math.max(rescuable, current),
    rescueDates: rescueDates.sort(),
  };
}

function runEndingAt(dates: Set<string>, last: string) {
  let length = 0;
  for (let date = last; dates.has(date); date = addDays(date, -1)) length += 1;
  return length;
}

function longestRun(sorted: string[]) {
  let best = 0;
  let run = 0;
  let previous = "";
  for (const date of sorted) {
    run = previous && addDays(previous, 1) === date ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  return best;
}

// Run lengths worth a word of congratulation after saving.
const MILESTONES = [3, 7, 14, 21, 30, 50, 60, 75, 100, 150, 200, 250, 300, 365, 500, 730, 1000];

export function isMilestone(length: number) {
  return MILESTONES.includes(length) || (length > 365 && length % 365 === 0);
}
