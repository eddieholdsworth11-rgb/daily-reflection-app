import { assertTimezone } from "./day";

export type NudgeSettings = {
  // "21:00", in the user's local time.
  reminderTime: string;
  // Repeat every 30 minutes until 22:30. The first reminder always fires.
  repeatNudges: boolean;
};

export const DEFAULT_NUDGE_SETTINGS: NudgeSettings = { reminderTime: "21:00", repeatNudges: true };

const REPEAT_MINUTES = 30;
const LAST_REPEAT = "22:30";
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isReminderTime(value: string) {
  return TIME.test(value);
}

function toMinutes(time: string) {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

function toTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

// The times a nudge goes out on a Day: the reminder, then every 30 minutes up to 22:30.
export function nudgeSlots({ reminderTime, repeatNudges }: NudgeSettings): string[] {
  const slots = [reminderTime];
  if (!repeatNudges) return slots;
  for (let at = toMinutes(reminderTime) + REPEAT_MINUTES; at <= toMinutes(LAST_REPEAT); at += REPEAT_MINUTES) {
    slots.push(toTime(at));
  }
  return slots;
}

// The local date and "HH:MM" time it is now in that timezone.
export function localDateAndTime(now: Date, timezone: string) {
  assertTimezone(timezone);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

// The nudge to send right now, or null. A slot stays sendable for 30 minutes, so a late or
// missed scheduler run still sends it, but never once the next slot has come round.
export function dueNudgeSlot({
  settings,
  localTime,
  hasEntryToday,
  sentSlotsToday,
}: {
  settings: NudgeSettings;
  localTime: string;
  hasEntryToday: boolean;
  sentSlotsToday: string[];
}): string | null {
  if (hasEntryToday) return null;
  const now = toMinutes(localTime);
  const latest = nudgeSlots(settings)
    .filter((slot) => toMinutes(slot) <= now)
    .at(-1);
  if (!latest || now - toMinutes(latest) >= REPEAT_MINUTES) return null;
  return sentSlotsToday.includes(latest) ? null : latest;
}
