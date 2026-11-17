import { describe, expect, it } from "vitest";
import { dayState, monthWeeks, parseView, shiftedDate, startOfWeek, viewRange, viewTitle } from "@/app/history/calendar";

describe("calendar periods", () => {
  it("starts weeks on Monday", () => {
    expect(startOfWeek("2026-11-16")).toBe("2026-11-16"); // a Monday
    expect(startOfWeek("2026-11-22")).toBe("2026-11-16"); // the Sunday after
    expect(viewRange("week", "2027-01-01")).toEqual({ from: "2026-12-28", to: "2027-01-03" });
  });

  it("covers whole months and years, including leap Februaries", () => {
    expect(viewRange("month", "2026-11-17")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(viewRange("month", "2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(viewRange("month", "2027-02-10")).toEqual({ from: "2027-02-01", to: "2027-02-28" });
    expect(viewRange("year", "2026-11-17")).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });

  it("steps to the next or previous period without skipping short months", () => {
    expect(shiftedDate("month", "2027-01-31", 1)).toBe("2027-02-01");
    expect(shiftedDate("month", "2026-12-15", 1)).toBe("2027-01-01");
    expect(shiftedDate("month", "2027-01-15", -1)).toBe("2026-12-01");
    expect(shiftedDate("week", "2026-11-19", -1)).toBe("2026-11-09");
    expect(shiftedDate("year", "2026-11-17", 1)).toBe("2027-01-01");
  });

  it("lays a month out in Monday-first rows of seven", () => {
    const weeks = monthWeeks("2026-11-17"); // 1 November 2026 is a Sunday
    expect(weeks[0]).toEqual([null, null, null, null, null, null, "2026-11-01"]);
    expect(weeks.at(-1)).toEqual(["2026-11-30", null, null, null, null, null, null]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(30);
  });

  it("titles each view", () => {
    expect(viewTitle("week", viewRange("week", "2026-11-17"))).toBe("16–22 November 2026");
    expect(viewTitle("month", viewRange("month", "2026-11-17"))).toBe("November 2026");
    expect(viewTitle("year", viewRange("year", "2026-11-17"))).toBe("2026");
  });

  it("opens on Month unless another view is asked for", () => {
    expect(parseView(undefined)).toBe("month");
    expect(parseView("decade")).toBe("month");
    expect(parseView("year")).toBe("year");
  });
});

describe("the state of each Day icon", () => {
  const today = "2026-11-17";
  const state = (date: string, extra: Partial<Parameters<typeof dayState>[1]> = {}) =>
    dayState(date, { today, firstEntryDate: "2026-11-05", hasEntry: false, backfillable: false, ...extra });

  it("highlights Days with an Entry", () => {
    expect(state("2026-11-10", { hasEntry: true })).toBe("entry");
    expect(state(today, { hasEntry: true })).toBe("entry");
  });

  it("marks today as still open, and recent missed Days as backfillable", () => {
    expect(state(today)).toBe("open");
    expect(state("2026-11-16", { backfillable: true })).toBe("backfillable");
  });

  it("shows missed Days only between the first Entry and today; everything else is grey", () => {
    expect(state("2026-11-10")).toBe("missed");
    expect(state("2026-11-04")).toBe("inactive");
    expect(state("2026-11-18")).toBe("inactive");
    expect(state("2026-11-10", { firstEntryDate: null })).toBe("inactive");
  });
});
