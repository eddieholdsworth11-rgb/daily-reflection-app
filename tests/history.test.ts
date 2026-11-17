import { beforeAll, describe, expect, it } from "vitest";
import { fixedClock } from "./support/fakes";
import { journalFor, noScores } from "./support/journal";
import { signedInUser, type TestUser } from "./support/users";

// Saves an Entry on `date` by setting the clock to midday that Day.
async function saveOn(user: TestUser, date: string, rawText: string, happiness: number | null = null) {
  const journal = journalFor(user, { clock: fixedClock(`${date}T12:00:00Z`) });
  return journal.saveEntry({ date, timezone: "UTC", tagIds: [], expectedUpdatedAt: null, scores: { ...noScores, happiness }, rawText });
}

const onThe20th = { clock: fixedClock("2026-11-20T12:00:00Z") };

describe("listing Days", () => {
  let user: TestUser;
  beforeAll(async () => {
    user = await signedInUser("history");
    await saveOn(user, "2026-11-14", "Before the range.");
    await saveOn(user, "2026-11-16", "Swam in the sea, felt great.", 8);
    await saveOn(user, "2026-11-18", "Long day of deep work on the GREAT report.");
    await saveOn(user, "2026-11-20", "Quiet one. 100% tired_out.");
  });

  it("returns every Day newest first, with gaps for Days that have no Entry", async () => {
    const { days, hasEarlier } = await journalFor(user, onThe20th).listDays({ from: "2026-11-15", to: "2026-11-20" }, "UTC");
    expect(days.map((d) => [d.date, d.entry?.rawText ?? null])).toEqual([
      ["2026-11-20", "Quiet one. 100% tired_out."],
      ["2026-11-19", null],
      ["2026-11-18", "Long day of deep work on the GREAT report."],
      ["2026-11-17", null],
      ["2026-11-16", "Swam in the sea, felt great."],
      ["2026-11-15", null],
    ]);
    expect(days[4].entry?.scores.happiness).toBe(8);
    expect(hasEarlier).toBe(true);
  });

  it("says when there is nothing earlier to show", async () => {
    const { hasEarlier } = await journalFor(user, onThe20th).listDays({ from: "2026-11-14", to: "2026-11-20" }, "UTC");
    expect(hasEarlier).toBe(false);
  });

  it("gives the date of the first Entry, so the calendar can grey out the Days before it", async () => {
    // Even for a range that starts long after it.
    const { firstEntryDate } = await journalFor(user, onThe20th).listDays({ from: "2026-11-19", to: "2026-11-20" }, "UTC");
    expect(firstEntryDate).toBe("2026-11-14");
  });

  it("never lists Days after today", async () => {
    const { days } = await journalFor(user, onThe20th).listDays({ from: "2026-11-19", to: "2026-11-30" }, "UTC");
    expect(days.map((d) => d.date)).toEqual(["2026-11-20", "2026-11-19"]);
  });

  it("search returns only the Days whose Entry matches, ignoring case, with no gaps", async () => {
    const journal = journalFor(user, onThe20th);
    const { days } = await journal.listDays({ from: "2026-11-01", to: "2026-11-20" }, "UTC", "great");
    expect(days.map((d) => d.date)).toEqual(["2026-11-18", "2026-11-16"]);
  });

  it("search needs every word to match", async () => {
    const journal = journalFor(user, onThe20th);
    const { days } = await journal.listDays({ from: "2026-11-01", to: "2026-11-20" }, "UTC", "  great   SEA ");
    expect(days.map((d) => d.date)).toEqual(["2026-11-16"]);
    const none = await journal.listDays({ from: "2026-11-01", to: "2026-11-20" }, "UTC", "great nothing-like-this");
    expect(none.days).toEqual([]);
  });

  it("treats % and _ in a search as ordinary characters", async () => {
    const journal = journalFor(user, onThe20th);
    const range = { from: "2026-11-01", to: "2026-11-20" };
    expect((await journal.listDays(range, "UTC", "100%")).days.map((d) => d.date)).toEqual(["2026-11-20"]);
    expect((await journal.listDays(range, "UTC", "tired_out")).days.map((d) => d.date)).toEqual(["2026-11-20"]);
    expect((await journal.listDays(range, "UTC", "%")).days.map((d) => d.date)).toEqual(["2026-11-20"]);
  });

  it("rejects a list longer than a year, unless searching", async () => {
    const journal = journalFor(user, onThe20th);
    await expect(journal.listDays({ from: "2025-01-01", to: "2026-11-20" }, "UTC")).rejects.toMatchObject({
      code: "invalid_range",
    });
    const { days } = await journal.listDays({ from: "2000-01-01", to: "2026-11-20" }, "UTC", "sea");
    expect(days).toHaveLength(1);
  });

  it("never includes another user's Entries", async () => {
    const stranger = await signedInUser("history-stranger");
    const { days } = await journalFor(stranger, onThe20th).listDays({ from: "2026-11-14", to: "2026-11-20" }, "UTC");
    expect(days.every((d) => d.entry === null)).toBe(true);
    expect((await journalFor(stranger, onThe20th).listDays({ from: "2026-11-14", to: "2026-11-20" }, "UTC")).firstEntryDate).toBeNull();
    const search = await journalFor(stranger, onThe20th).listDays({ from: "2000-01-01", to: "2026-11-20" }, "UTC", "great");
    expect(search.days).toEqual([]);
  });
});
