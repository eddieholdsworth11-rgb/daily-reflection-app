import { addDays, assertDate } from "@/server/journal/day";
import type { DayRange } from "@/server/journal/journal";

export const VIEWS = ["week", "month", "year"] as const;
export type CalendarView = (typeof VIEWS)[number];

export function parseView(value: unknown): CalendarView {
  return VIEWS.find((view) => view === value) ?? "month";
}

export function isDate(value: unknown): value is string {
  try {
    assertDate(String(value));
    return true;
  } catch {
    return false;
  }
}

// Weeks start on Monday.
export function startOfWeek(date: string) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

function utcDate(year: number, monthIndex: number, day: number) {
  return new Date(Date.UTC(year, monthIndex, day)).toISOString().slice(0, 10);
}

function yearAndMonth(date: string) {
  return { year: Number(date.slice(0, 4)), monthIndex: Number(date.slice(5, 7)) - 1 };
}

// The week, month or year that holds `date`.
export function viewRange(view: CalendarView, date: string): DayRange {
  const { year, monthIndex } = yearAndMonth(date);
  if (view === "week") {
    const from = startOfWeek(date);
    return { from, to: addDays(from, 6) };
  }
  if (view === "month") return { from: utcDate(year, monthIndex, 1), to: utcDate(year, monthIndex + 1, 0) };
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

// The start of the next or previous week, month or year.
export function shiftedDate(view: CalendarView, date: string, step: 1 | -1) {
  const { from } = viewRange(view, date);
  const { year, monthIndex } = yearAndMonth(from);
  if (view === "week") return addDays(from, 7 * step);
  if (view === "month") return utcDate(year, monthIndex + step, 1);
  return `${year + step}-01-01`;
}

// The month's dates in rows of seven, Monday first, padded with nulls.
export function monthWeeks(date: string): (string | null)[][] {
  const { from, to } = viewRange("month", date);
  const cells: (string | null)[] = Array.from({ length: (new Date(`${from}T00:00:00Z`).getUTCDay() + 6) % 7 }, () => null);
  for (let day = from; day <= to; day = addDays(day, 1)) cells.push(day);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7));
}

// entry: has an Entry. open: today, not written yet. backfillable: missed, can still get a late Entry.
// missed: no Entry, between the first Entry and today. inactive: before the first Entry, or still to come.
export type DayState = "entry" | "open" | "backfillable" | "missed" | "inactive";

export function dayState(
  date: string,
  { today, firstEntryDate, hasEntry, backfillable }: { today: string; firstEntryDate: string | null; hasEntry: boolean; backfillable: boolean },
): DayState {
  if (hasEntry) return "entry";
  if (date === today) return "open";
  if (backfillable) return "backfillable";
  if (date > today || firstEntryDate === null || date < firstEntryDate) return "inactive";
  return "missed";
}

const dayMonthYear = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const monthYear = new Intl.DateTimeFormat("en-AU", { month: "long", year: "numeric", timeZone: "UTC" });
const monthOnly = new Intl.DateTimeFormat("en-AU", { month: "long", timeZone: "UTC" });

const asDate = (date: string) => new Date(`${date}T00:00:00Z`);

// "16–22 November 2026", "November 2026" or "2026".
export function viewTitle(view: CalendarView, { from, to }: DayRange) {
  if (view === "week") return dayMonthYear.formatRange(asDate(from), asDate(to));
  if (view === "month") return monthYear.format(asDate(from));
  return from.slice(0, 4);
}

export function monthName(date: string) {
  return monthOnly.format(asDate(date));
}
