import { describe, expect, it } from "vitest";
import { isMilestone, streakFrom } from "@/server/journal/streak";

const today = "2026-11-24";

describe("the streak", () => {
  it("is zero for an empty journal", () => {
    expect(streakFrom([], today)).toEqual({ current: 0, best: 0, todayDone: false, rescuable: 0, rescueDates: [] });
  });

  it("counts Days in a row ending today", () => {
    const streak = streakFrom(["2026-11-20", "2026-11-22", "2026-11-23", "2026-11-24"], today);
    expect(streak).toMatchObject({ current: 3, todayDone: true });
  });

  it("stays alive until midnight when today has no Entry yet", () => {
    const streak = streakFrom(["2026-11-21", "2026-11-22", "2026-11-23"], today);
    expect(streak).toMatchObject({ current: 3, todayDone: false });
  });

  it("is broken by a missed Day", () => {
    expect(streakFrom(["2026-11-21", "2026-11-22"], today).current).toBe(0);
  });

  it("remembers the best run", () => {
    const dates = ["2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04", "2026-10-06", "2026-11-24"];
    expect(streakFrom(dates, today)).toMatchObject({ current: 1, best: 4 });
  });

  it("offers a late Entry for a missed Day that would join the streak back up", () => {
    const streak = streakFrom(["2026-11-20", "2026-11-21", "2026-11-22", "2026-11-24"], today);
    expect(streak).toMatchObject({ current: 1, rescuable: 5, rescueDates: ["2026-11-23"] });
  });

  it("offers every missed Day in the window when it takes more than one", () => {
    const streak = streakFrom(["2026-11-19", "2026-11-20", "2026-11-23"], today);
    expect(streak).toMatchObject({ current: 1, rescuable: 5, rescueDates: ["2026-11-21", "2026-11-22"] });
  });

  it("offers nothing when late Entries would only add Days, not join an older run", () => {
    const streak = streakFrom(["2026-11-24"], today);
    expect(streak).toMatchObject({ current: 1, rescuable: 1, rescueDates: [] });
  });

  it("offers nothing when the gap is older than the backfill window", () => {
    const streak = streakFrom(["2026-11-15", "2026-11-16", "2026-11-24"], today);
    expect(streak.rescueDates).toEqual([]);
  });

  it("ignores Entries after today, such as from a device ahead in time", () => {
    expect(streakFrom(["2026-11-24", "2026-11-25"], today).current).toBe(1);
  });
});

describe("milestones", () => {
  it("celebrates a few round numbers, not every Day", () => {
    expect([3, 7, 30, 100, 365, 730].every(isMilestone)).toBe(true);
    expect([1, 2, 4, 8, 99].some(isMilestone)).toBe(false);
  });
});
