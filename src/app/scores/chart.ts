import { addDays } from "@/server/journal/day";
import { SCORE_NAMES, type ScoredDay, type ScoreName } from "@/server/journal/entry";

// The plain maths behind the Scores chart: where each Day and Score sits, and where the
// lines break. Kept apart from the drawing so it can be tested on its own.

export const SCORE_LABELS: Record<ScoreName, string> = {
  happiness: "Happiness",
  contentment: "Contentment",
  productivity: "Productivity",
};

const LOWEST = 1;
const HIGHEST = 10;
export const Y_TICKS = [1, 4, 7, 10];
// Over a week, every Day with a Score gets a dot. Longer ranges only dot Days on their own,
// as daily dots crowd the line on a phone.
const DOTS_UP_TO_DAYS = 7;

export type Size = { width: number; height: number };
export type Padding = { top: number; right: number; bottom: number; left: number };
export type Point = { date: string; x: number; y: number; value: number };
export type Line = { name: ScoreName; paths: string[]; dots: Point[] };

const asTime = (date: string) => Date.parse(`${date}T00:00:00Z`);

export function daysBetween(from: string, to: string) {
  return Math.round((asTime(to) - asTime(from)) / 86_400_000);
}

export function chartScales(range: { from: string; to: string }, size: Size, padding: Padding) {
  const span = daysBetween(range.from, range.to);
  const plotWidth = size.width - padding.left - padding.right;
  const plotHeight = size.height - padding.top - padding.bottom;
  return {
    // A one-Day range sits in the middle.
    x: (date: string) => padding.left + (span === 0 ? plotWidth / 2 : (daysBetween(range.from, date) / span) * plotWidth),
    y: (value: number) => padding.top + ((HIGHEST - value) / (HIGHEST - LOWEST)) * plotHeight,
  };
}

// One line per Score. A Day with no Entry, or with that Score unset, breaks the line, so a gap
// never reads as a low Score.
export function scoreLines(days: ScoredDay[], range: { from: string; to: string }, size: Size, padding: Padding): Line[] {
  const { x, y } = chartScales(range, size, padding);
  const dotEverything = daysBetween(range.from, range.to) < DOTS_UP_TO_DAYS;
  return SCORE_NAMES.map((name) => {
    const runs: Point[][] = [];
    let previousDate: string | null = null;
    for (const day of days) {
      const value = day.scores[name];
      if (value === null) {
        previousDate = null;
        continue;
      }
      const point = { date: day.date, x: round(x(day.date)), y: round(y(value)), value };
      if (previousDate !== null && addDays(previousDate, 1) === day.date) runs.at(-1)!.push(point);
      else runs.push([point]);
      previousDate = day.date;
    }
    return {
      name,
      paths: runs.filter((run) => run.length > 1).map((run) => run.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ")),
      dots: runs.filter((run) => dotEverything || run.length === 1).flat(),
    };
  });
}

// Labels along the bottom, spaced to suit the range: weekdays, dates, months or years.
export function xTicks(range: { from: string; to: string }): { date: string; label: string }[] {
  const span = daysBetween(range.from, range.to);
  const dates: string[] = [];
  let format: Intl.DateTimeFormat;
  if (span < 7) {
    format = new Intl.DateTimeFormat("en-AU", { weekday: "short", timeZone: "UTC" });
    for (let date = range.from; date <= range.to; date = addDays(date, 1)) dates.push(date);
  } else if (span <= 31) {
    format = new Intl.DateTimeFormat("en-AU", { day: "numeric", timeZone: "UTC" });
    for (let date = range.from; date <= range.to; date = addDays(date, 7)) dates.push(date);
  } else {
    const byYear = span > 400;
    format = new Intl.DateTimeFormat("en-AU", byYear ? { year: "numeric", timeZone: "UTC" } : { month: "short", timeZone: "UTC" });
    for (let date = range.from; date <= range.to; date = addDays(date, 1)) {
      if (date.endsWith(byYear ? "-01-01" : "-01") || date === range.from) dates.push(date);
    }
  }
  return dates.map((date) => ({ date, label: format.format(new Date(`${date}T00:00:00Z`)) }));
}

// The average of each Score over the Days that have it, to one decimal place.
export function averages(days: ScoredDay[]): Record<ScoreName, number | null> {
  return Object.fromEntries(
    SCORE_NAMES.map((name) => {
      const values = days.map((day) => day.scores[name]).filter((value): value is number => value !== null);
      return [name, values.length ? round(values.reduce((sum, value) => sum + value, 0) / values.length) : null];
    }),
  ) as Record<ScoreName, number | null>;
}

// The Day nearest to `x`, among the Days that have an Entry, for the hover readout.
export function nearestDay(days: ScoredDay[], x: number, xOf: (date: string) => number): ScoredDay | null {
  let nearest: ScoredDay | null = null;
  for (const day of days) {
    if (!nearest || Math.abs(xOf(day.date) - x) < Math.abs(xOf(nearest.date) - x)) nearest = day;
  }
  return nearest;
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}
