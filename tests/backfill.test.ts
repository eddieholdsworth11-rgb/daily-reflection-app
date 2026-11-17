import { describe, expect, it } from "vitest";
import { fixedClock } from "./support/fakes";
import { journalFor, noScores } from "./support/journal";
import { signedInUser } from "./support/users";

// Today is 20 Nov 2026 throughout.
const on20th = { clock: fixedClock("2026-11-20T09:00:00Z") };
const late = (date: string, rawText = "Catching up.") => ({
  date, timezone: "UTC", tagIds: [], expectedUpdatedAt: null, scores: { ...noScores, contentment: 5 }, rawText,
});

describe("Backfill", () => {
  it("accepts each of the three Days before today, marked late", async () => {
    const journal = journalFor(await signedInUser("backfill"), on20th);
    for (const date of ["2026-11-19", "2026-11-18", "2026-11-17"]) {
      expect(await journal.getDay(date, "UTC")).toMatchObject({ editable: false, backfillable: true, entry: null });
      const entry = await journal.saveEntry(late(date));
      expect(entry).toMatchObject({ date, isLate: true });
      expect(await journal.getDay(date, "UTC")).toMatchObject({ backfillable: false, entry: { isLate: true } });
    }
  });

  it("rejects four Days back", async () => {
    const journal = journalFor(await signedInUser("backfill-too-old"), on20th);
    expect((await journal.getDay("2026-11-16", "UTC")).backfillable).toBe(false);
    await expect(journal.saveEntry(late("2026-11-16"))).rejects.toMatchObject({ code: "day_not_editable" });
  });

  it("rejects a Day that already has an Entry", async () => {
    const user = await signedInUser("backfill-existing");
    const onThe18th = journalFor(user, { clock: fixedClock("2026-11-18T20:00:00Z") });
    await onThe18th.saveEntry(late("2026-11-18", "Written on the night."));

    const journal = journalFor(user, on20th);
    expect((await journal.getDay("2026-11-18", "UTC")).backfillable).toBe(false);
    await expect(journal.saveEntry(late("2026-11-18", "A second go."))).rejects.toMatchObject({ code: "day_not_editable" });
    expect((await journal.getDay("2026-11-18", "UTC")).entry).toMatchObject({ rawText: "Written on the night.", isLate: false });
  });

  it("allows only one backfill: a backfilled Day cannot then be edited", async () => {
    const journal = journalFor(await signedInUser("backfill-once"), on20th);
    const entry = await journal.saveEntry(late("2026-11-19"));
    await expect(
      journal.saveEntry({ ...late("2026-11-19", "Changed my mind."), tagIds: [], expectedUpdatedAt: entry.updatedAt }),
    ).rejects.toMatchObject({ code: "day_not_editable" });
    await expect(journal.saveEntry(late("2026-11-19", "Another try."))).rejects.toMatchObject({ code: "day_not_editable" });
  });

  it("a backfill repeated after a dropped connection still succeeds", async () => {
    const journal = journalFor(await signedInUser("backfill-retry"), on20th);
    const first = await journal.saveEntry(late("2026-11-19"));
    expect((await journal.saveEntry(late("2026-11-19"))).id).toBe(first.id);
  });

  it("today's Entry is not marked late, and future Days are refused", async () => {
    const journal = journalFor(await signedInUser("backfill-today"), on20th);
    expect((await journal.saveEntry(late("2026-11-20"))).isLate).toBe(false);
    expect((await journal.getDay("2026-11-21", "UTC")).backfillable).toBe(false);
    await expect(journal.saveEntry(late("2026-11-21"))).rejects.toMatchObject({ code: "day_not_editable" });
  });

  it("counts the three Days in the device's timezone", async () => {
    // 20 Nov 09:00 UTC is already 20 Nov 22:00 in Auckland and still 19 Nov in Honolulu.
    const journal = journalFor(await signedInUser("backfill-timezone"), on20th);
    expect((await journal.getDay("2026-11-17", "Pacific/Auckland")).backfillable).toBe(true);
    expect((await journal.getDay("2026-11-16", "Pacific/Honolulu")).backfillable).toBe(true);
    expect((await journal.getDay("2026-11-16", "Pacific/Auckland")).backfillable).toBe(false);
  });

  it("History marks the missed Days that can still be backfilled", async () => {
    const user = await signedInUser("backfill-list");
    await journalFor(user, { clock: fixedClock("2026-11-18T20:00:00Z") }).saveEntry(late("2026-11-18"));
    const { days } = await journalFor(user, on20th).listDays({ from: "2026-11-15", to: "2026-11-20" }, "UTC");
    expect(days.map((d) => [d.date, d.backfillable])).toEqual([
      ["2026-11-20", false],
      ["2026-11-19", true],
      ["2026-11-18", false],
      ["2026-11-17", true],
      ["2026-11-16", false],
      ["2026-11-15", false],
    ]);
  });
});
