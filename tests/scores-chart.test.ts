import { describe, expect, it } from "vitest";
import { averages, chartScales, nearestDay, scoreLines, xTicks } from "@/app/scores/chart";
import type { ScoredDay } from "@/server/journal/entry";

const size = { width: 130, height: 110 };
const padding = { top: 10, right: 10, bottom: 10, left: 10 };
const day = (date: string, happiness: number | null, contentment: number | null = null, productivity: number | null = null): ScoredDay => ({
  date,
  scores: { happiness, contentment, productivity },
});

describe("the Scores chart", () => {
  it("spreads the range across the width, with 10 at the top and 1 at the bottom", () => {
    const { x, y } = chartScales({ from: "2026-11-01", to: "2026-11-11" }, size, padding);
    expect([x("2026-11-01"), x("2026-11-06"), x("2026-11-11")]).toEqual([10, 65, 120]);
    expect([y(10), y(1)]).toEqual([10, 100]);
    expect(chartScales({ from: "2026-11-01", to: "2026-11-01" }, size, padding).x("2026-11-01")).toBe(65);
  });

  it("breaks a line at a Day with no Entry, and at an unset Score, never drawing them as zero", () => {
    const days = [day("2026-11-01", 5), day("2026-11-02", 6), day("2026-11-04", 7), day("2026-11-05", null, 3), day("2026-11-06", 8)];
    const [happiness, contentment] = scoreLines(days, { from: "2026-11-01", to: "2026-11-11" }, size, padding);
    // 1–2 November joins up; 4 November stands alone (3rd missing, 5th unset); so does the 6th.
    expect(happiness.paths).toHaveLength(1);
    expect(happiness.paths[0]).toMatch(/^M10 \d+(\.\d)? L21 \d+(\.\d)?$/);
    expect(happiness.dots.map((dot) => dot.date)).toEqual(["2026-11-04", "2026-11-06"]);
    expect(contentment.paths).toEqual([]);
    expect(contentment.dots.map((dot) => dot.value)).toEqual([3]);
  });

  it("dots every Day in a week", () => {
    const [happiness] = scoreLines([day("2026-11-16", 5), day("2026-11-17", 6)], { from: "2026-11-16", to: "2026-11-22" }, size, padding);
    expect(happiness.paths).toHaveLength(1);
    expect(happiness.dots).toHaveLength(2);
  });

  it("only dots Days on their own once the range is longer than a week", () => {
    const days = [day("2026-03-01", 5), day("2026-03-02", 6), day("2026-06-01", 7)];
    const [happiness] = scoreLines(days, { from: "2026-01-01", to: "2026-12-31" }, size, padding);
    expect(happiness.paths).toHaveLength(1);
    expect(happiness.dots.map((dot) => dot.date)).toEqual(["2026-06-01"]);
  });

  it("labels weekdays, dates, months or years to suit the range", () => {
    expect(xTicks({ from: "2026-11-16", to: "2026-11-22" }).map((tick) => tick.label)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect(xTicks({ from: "2026-11-01", to: "2026-11-30" }).map((tick) => tick.label)).toEqual(["1", "8", "15", "22", "29"]);
    expect(xTicks({ from: "2026-01-01", to: "2026-12-31" }).map((tick) => tick.label)).toHaveLength(12);
    expect(xTicks({ from: "2025-06-10", to: "2027-02-01" }).map((tick) => tick.label)).toEqual(["2025", "2026", "2027"]);
  });

  it("averages each Score over the Days that have it", () => {
    expect(averages([day("2026-11-01", 5, 4), day("2026-11-02", 6), day("2026-11-03", 8)])).toEqual({
      happiness: 6.3,
      contentment: 4,
      productivity: null,
    });
  });

  it("finds the Day with an Entry nearest the pointer", () => {
    const days = [day("2026-11-01", 5), day("2026-11-05", 6)];
    const { x } = chartScales({ from: "2026-11-01", to: "2026-11-11" }, size, padding);
    expect(nearestDay(days, x("2026-11-02"), x)?.date).toBe("2026-11-01");
    expect(nearestDay(days, x("2026-11-04"), x)?.date).toBe("2026-11-05");
    expect(nearestDay([], 50, x)).toBeNull();
  });
});
