import { describe, expect, it } from "vitest";
import { csvRecords } from "./support/csv";
import { fixedClock } from "./support/fakes";
import { journalFor, noScores } from "./support/journal";
import { signedInUser, type TestUser } from "./support/users";

const STARTER_COLUMNS = [
  "tag: exercise", "tag: reading", "tag: deep work", "tag: outside comfort zone", "tag: social time",
  "tag: good sleep", "tag: outdoors", "tag: alcohol", "tag: screen-heavy day", "tag: learning something",
];


async function tagIds(user: TestUser, ...names: string[]) {
  const tags = await journalFor(user).listTags();
  return names.map((name) => tags.find((t) => t.name === name)!.id);
}

describe("exportCsv", () => {
  it("has the date, timezone, Scores, late flag and both texts, then one column per Tag", async () => {
    const user = await signedInUser("export-columns");
    const { header, records } = csvRecords(await journalFor(user).exportCsv());
    expect(header).toEqual([
      "date", "timezone", "happiness", "contentment", "productivity", "is_late", "raw_text", "journal_version",
      ...STARTER_COLUMNS,
    ]);
    expect(records).toEqual([]);
  });

  it("writes one row per Entry, oldest first, with the late flag, timezone and Tags as 0 or 1", async () => {
    const user = await signedInUser("export-rows");
    const [exercise, reading] = await tagIds(user, "exercise", "reading");
    await journalFor(user, { clock: fixedClock("2026-11-16T12:00:00Z") }).saveEntry({
      date: "2026-11-16", timezone: "Australia/Sydney", expectedUpdatedAt: null,
      scores: { happiness: 7, contentment: 6, productivity: 8 }, rawText: "On time.", tagIds: [exercise, reading],
    });
    // Backfilled the next day, so marked late. Scores left unset.
    await journalFor(user, { clock: fixedClock("2026-11-16T20:00:00Z") }).saveEntry({
      date: "2026-11-15", timezone: "UTC", expectedUpdatedAt: null, scores: noScores, rawText: "Caught up.", tagIds: [],
    });

    const { records } = csvRecords(await journalFor(user).exportCsv());
    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      date: "2026-11-15", timezone: "UTC", happiness: "", contentment: "", productivity: "",
      is_late: "1", raw_text: "Caught up.", journal_version: "", "tag: exercise": "0", "tag: reading": "0",
    });
    expect(records[1]).toMatchObject({
      date: "2026-11-16", timezone: "Australia/Sydney", happiness: "7", contentment: "6", productivity: "8",
      is_late: "0", raw_text: "On time.", "tag: exercise": "1", "tag: reading": "1", "tag: alcohol": "0",
    });
  });

  it("keeps a column for retired Tags, with past Entries still marked", async () => {
    const user = await signedInUser("export-retired");
    const [alcohol] = await tagIds(user, "alcohol");
    await journalFor(user, { clock: fixedClock("2026-11-17T12:00:00Z") }).saveEntry({
      date: "2026-11-17", timezone: "UTC", expectedUpdatedAt: null, scores: noScores, rawText: "Big night.", tagIds: [alcohol],
    });
    await journalFor(user).retireTag(alcohol);
    await journalFor(user).addTag("cold swim");

    const { header, records } = csvRecords(await journalFor(user).exportCsv());
    expect(header).toContain("tag: alcohol");
    expect(header.at(-1)).toBe("tag: cold swim");
    expect(records[0]).toMatchObject({ "tag: alcohol": "1", "tag: cold swim": "0" });
  });

  it("escapes commas, quotes and line breaks so the text comes back exactly", async () => {
    const user = await signedInUser("export-escaping");
    const rawText = 'Said "no", then yes.\nNew line, and a comma.\r\nWindows line too 🌙';
    await journalFor(user, { clock: fixedClock("2026-11-17T12:00:00Z") }).saveEntry({
      date: "2026-11-17", timezone: "UTC", expectedUpdatedAt: null, scores: noScores, rawText, tagIds: [],
    });
    const { records } = csvRecords(await journalFor(user).exportCsv());
    expect(records).toHaveLength(1);
    expect(records[0].raw_text).toBe(rawText);
  });

  it("includes every Entry, past the API's 1,000-row page", async () => {
    const user = await signedInUser("export-many");
    // Written straight to the table to keep the test quick; still through row-level security.
    const rows = Array.from({ length: 1005 }, (_, i) => {
      const date = new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10);
      return { entry_date: date, timezone: "UTC", raw_text: `Day ${i + 1}` };
    });
    const { error } = await user.supabase.from("entries").insert(rows);
    expect(error).toBeNull();

    const { records } = csvRecords(await journalFor(user).exportCsv());
    expect(records).toHaveLength(1005);
    expect(records[0].raw_text).toBe("Day 1");
    expect(records.at(-1)?.raw_text).toBe("Day 1005");
  });

  it("contains only the signed-in user's journal", async () => {
    const [owner, stranger] = await Promise.all([signedInUser("export-owner"), signedInUser("export-stranger")]);
    await journalFor(owner, { clock: fixedClock("2026-11-17T12:00:00Z") }).saveEntry({
      date: "2026-11-17", timezone: "UTC", expectedUpdatedAt: null, scores: noScores, rawText: "Mine only.", tagIds: [],
    });
    const { records } = csvRecords(await journalFor(stranger).exportCsv());
    expect(records).toEqual([]);
  });
});
