import { JournalError } from "./entry";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// The calendar date it is right now for someone in that timezone.
export function localDate(now: Date, timezone: string): string {
  assertTimezone(timezone);
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function assertTimezone(timezone: string) {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: timezone });
  } catch {
    throw new JournalError("invalid_timezone", `Unknown timezone: ${timezone}`);
  }
}

export function assertDate(date: string) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!ISO_DATE.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new JournalError("invalid_date", `Not a calendar date: ${date}`);
  }
}
