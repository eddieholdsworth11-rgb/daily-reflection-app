import { describe, expect, it } from "vitest";
import type { Scores } from "@/server/journal/entry";
import { fixedClock } from "./support/fakes";
import { journalFor, noScores } from "./support/journal";
import { signedInUser, type TestUser } from "./support/users";

// Each Entry saved on its own Day, as it would have been on that night.
async function saveOn(user: TestUser, date: string, scores: Partial<Scores>) {
  await journalFor(user, { clock: fixedClock(`${date}T12:00:00Z`) }).saveEntry({
    date, timezone: "UTC", tagIds: [], expectedUpdatedAt: null, rawText: "A Day.", scores: { ...noScores, ...scores },
  });
}

const november = { from: "2026-11-01", to: "2026-11-30" };

describe("Scores over time", () => {
  it("gives each Entry's Scores in the range, oldest first, with unset Scores left out", async () => {
    const user = await signedInUser("scores-range");
    await saveOn(user, "2026-10-31", { happiness: 2 });
    await saveOn(user, "2026-11-03", { happiness: 7, contentment: 6, productivity: 5 });
    await saveOn(user, "2026-11-10", { happiness: 8 });

    const series = await journalFor(user, { clock: fixedClock("2026-11-17T12:00:00Z") }).scoreSeries(november, "UTC");
    expect(series).toEqual({
      from: "2026-11-01",
      // Never past today.
      to: "2026-11-17",
      hasEarlier: true,
      days: [
        { date: "2026-11-03", scores: { happiness: 7, contentment: 6, productivity: 5 } },
        { date: "2026-11-10", scores: { happiness: 8, contentment: null, productivity: null } },
      ],
    });
  });

  it("covers the whole journal for all time, from the first Entry to today", async () => {
    const user = await signedInUser("scores-all");
    const journal = journalFor(user, { clock: fixedClock("2026-11-17T12:00:00Z") });
    expect(await journal.scoreSeries("all", "UTC")).toEqual({ from: "2026-11-17", to: "2026-11-17", hasEarlier: false, days: [] });

    await saveOn(user, "2026-09-02", { contentment: 4 });
    await saveOn(user, "2026-11-16", { contentment: 9 });
    const all = await journal.scoreSeries("all", "UTC");
    expect(all).toMatchObject({ from: "2026-09-02", to: "2026-11-17", hasEarlier: false });
    expect(all.days.map((day) => day.scores.contentment)).toEqual([4, 9]);
  });

  it("follows the device's Day, so today ends at local midnight", async () => {
    const user = await signedInUser("scores-timezone");
    // 11:30pm on 17 November in UTC is already the morning of 18 November in Sydney.
    const journal = journalFor(user, { clock: fixedClock("2026-11-17T23:30:00Z") });
    expect((await journal.scoreSeries(november, "Australia/Sydney")).to).toBe("2026-11-18");
    expect((await journal.scoreSeries(november, "UTC")).to).toBe("2026-11-17");
  });

  it("never includes another user's Scores", async () => {
    const [owner, stranger] = await Promise.all([signedInUser("scores-owner"), signedInUser("scores-stranger")]);
    await saveOn(owner, "2026-11-03", { happiness: 9 });
    const series = await journalFor(stranger, { clock: fixedClock("2026-11-17T12:00:00Z") }).scoreSeries(november, "UTC");
    expect(series.days).toEqual([]);
    expect(series.hasEarlier).toBe(false);
  });

  it("refuses dates that aren't dates", async () => {
    const journal = journalFor(await signedInUser("scores-bad-range"));
    await expect(journal.scoreSeries({ from: "November", to: "2026-11-30" }, "UTC")).rejects.toMatchObject({ code: "invalid_date" });
  });
});
