import { beforeAll, describe, expect, it } from "vitest";
import { journalFor, noScores } from "./support/journal";
import { signedInUser, type TestUser } from "./support/users";

const today = { date: "2026-11-17", timezone: "UTC" };
const newEntry = { ...today, tagIds: [], expectedUpdatedAt: null };

describe("today's Entry", () => {
  let user: TestUser;
  beforeAll(async () => {
    user = await signedInUser("journal");
  });

  it("starts as an empty, editable Day", async () => {
    const fresh = await signedInUser("empty-day");
    const day = await journalFor(fresh).getDay(today.date, today.timezone);
    expect(day).toEqual({ ...today, entry: null, editable: true, backfillable: false });
  });

  it("saves text with Scores and returns it from getDay", async () => {
    const journal = journalFor(await signedInUser("both"));
    await journal.saveEntry({
      ...newEntry,
      scores: { happiness: 7, contentment: 6, productivity: 8 },
      rawText: "Good run this morning.",
    });

    const { entry } = await journal.getDay(today.date, today.timezone);
    expect(entry).toMatchObject({
      date: today.date,
      timezone: "UTC",
      scores: { happiness: 7, contentment: 6, productivity: 8 },
      rawText: "Good run this morning.",
      journalVersion: null,
      isLate: false,
    });
  });

  it("saves text only, leaving every Score empty rather than a default", async () => {
    const journal = journalFor(await signedInUser("text-only"));
    await journal.saveEntry({ ...newEntry, scores: noScores, rawText: "Just words tonight." });
    const { entry } = await journal.getDay(today.date, today.timezone);
    expect(entry?.scores).toEqual(noScores);
  });

  it("saves Scores only, with no text", async () => {
    const journal = journalFor(await signedInUser("scores-only"));
    await journal.saveEntry({ ...newEntry, scores: { ...noScores, contentment: 4 }, rawText: "" });
    const { entry } = await journal.getDay(today.date, today.timezone);
    expect(entry).toMatchObject({ scores: { ...noScores, contentment: 4 }, rawText: "" });
  });

  it("stores the Raw text exactly as typed", async () => {
    const rawText = "  two spaces first\n\nthen a blank line, an emoji 🌙 and trailing space  ";
    const journal = journalFor(await signedInUser("exact"));
    await journal.saveEntry({ ...newEntry, scores: noScores, rawText });
    const { entry } = await journal.getDay(today.date, today.timezone);
    expect(entry?.rawText).toBe(rawText);
  });

  it("updates on a second save for the same Day instead of adding another Entry", async () => {
    const journal = journalFor(user);
    const first = await journal.saveEntry({ ...newEntry, scores: { ...noScores, happiness: 3 }, rawText: "First go." });
    const second = await journal.saveEntry({ ...today, tagIds: [], expectedUpdatedAt: first.updatedAt, scores: { ...noScores, happiness: 9 }, rawText: "Second go." });

    expect(second.id).toBe(first.id);
    const { entry } = await journal.getDay(today.date, today.timezone);
    expect(entry).toMatchObject({ id: first.id, rawText: "Second go.", scores: { happiness: 9 } });

    const { count } = await user.supabase.from("entries").select("*", { count: "exact", head: true });
    expect(count).toBe(1);
  });

  it("rejects an Entry with no text and no Scores", async () => {
    await expect(
      journalFor(user).saveEntry({ ...newEntry, scores: noScores, rawText: "   " }),
    ).rejects.toMatchObject({ code: "empty_entry" });
  });

  it("rejects Scores outside 1 to 10", async () => {
    for (const bad of [0, 11, 5.5]) {
      await expect(
        journalFor(user).saveEntry({ ...newEntry, scores: { ...noScores, happiness: bad }, rawText: "" }),
      ).rejects.toMatchObject({ code: "invalid_score" });
    }
  });

  it("only saves the current Day", async () => {
    await expect(
      journalFor(user).saveEntry({ date: "2026-11-18", timezone: "UTC", tagIds: [], expectedUpdatedAt: null, scores: noScores, rawText: "Tomorrow?" }),
    ).rejects.toMatchObject({ code: "day_not_editable" });
  });

  it("rejects a malformed date or unknown timezone", async () => {
    await expect(journalFor(user).getDay("2026-02-30", "UTC")).rejects.toMatchObject({ code: "invalid_date" });
    await expect(
      journalFor(user).saveEntry({ ...newEntry, timezone: "Mars/Olympus", scores: noScores, rawText: "Hi" }),
    ).rejects.toMatchObject({ code: "invalid_timezone" });
  });

  it("works out today in the caller's timezone", async () => {
    // 17 Nov 20:00 UTC is already 18 Nov in Sydney (UTC+11).
    const journal = journalFor(user, { clock: { now: () => new Date("2026-11-17T20:00:00Z") } });
    expect(journal.today("UTC")).toBe("2026-11-17");
    expect(journal.today("Australia/Sydney")).toBe("2026-11-18");
  });
});
