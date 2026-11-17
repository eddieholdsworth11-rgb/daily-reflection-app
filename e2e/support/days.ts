import type { Page } from "@playwright/test";
import { formatDay } from "../../src/app/_shared/format-day";
import { addDays } from "../../src/server/journal/day";

export { addDays };

// Today as the browser sees it. The app takes its timezone from the browser, so this matches the server.
export function browserToday(page: Page) {
  return page.evaluate(() => new Date().toLocaleDateString("en-CA"));
}

// The calendar's label for a Day icon, e.g. "Tuesday 17 November: Entry".
export function dayIcon(date: string, state: string) {
  return `${formatDay(date)}: ${state}`;
}
