import { describe, expect, it } from "vitest";
import { fixedClock } from "./support/fakes";
import { journalFor, noScores } from "./support/journal";
import { signedInUser } from "./support/users";

// Each case: the instant of local midnight starting 18 Nov 2026 in that timezone.
const MIDNIGHTS = [
  { timezone: "UTC", midnight: "2026-11-18T00:00:00Z" },
  { timezone: "Australia/Sydney", midnight: "2026-11-17T13:00:00Z" }, // UTC+11, daylight saving
  { timezone: "Asia/Kolkata", midnight: "2026-11-17T18:30:00Z" }, // UTC+5:30
  { timezone: "America/Los_Angeles", midnight: "2026-11-18T08:00:00Z" }, // UTC-8
  { timezone: "Pacific/Kiritimati", midnight: "2026-11-17T10:00:00Z" }, // UTC+14
  { timezone: "Pacific/Pago_Pago", midnight: "2026-11-18T11:00:00Z" }, // UTC-11
];

function secondsFrom(iso: string, seconds: number) {
  return new Date(new Date(iso).getTime() + seconds * 1000).toISOString();
}

describe("the Day ends at local midnight", () => {
  for (const { timezone, midnight } of MIDNIGHTS) {
    it(`saves either side of midnight land on different Days in ${timezone}`, async () => {
      const user = await signedInUser("midnight");
      const before = journalFor(user, { clock: fixedClock(secondsFrom(midnight, -1)) });
      const after = journalFor(user, { clock: fixedClock(midnight) });

      expect(before.today(timezone)).toBe("2026-11-17");
      expect(after.today(timezone)).toBe("2026-11-18");

      const late = await before.saveEntry({
        date: "2026-11-17", timezone, tagIds: [], expectedUpdatedAt: null, scores: noScores, rawText: "Just before midnight.",
      });
      const early = await after.saveEntry({
        date: "2026-11-18", timezone, tagIds: [], expectedUpdatedAt: null, scores: noScores, rawText: "Just after midnight.",
      });

      expect(early.id).not.toBe(late.id);
      expect((await after.getDay("2026-11-17", timezone)).entry?.rawText).toBe("Just before midnight.");
      expect((await after.getDay("2026-11-18", timezone)).entry?.rawText).toBe("Just after midnight.");
    });
  }
});

describe("an ended Day is read-only", () => {
  it("is shown, but not editable, once midnight has passed", async () => {
    const user = await signedInUser("ended");
    const evening = journalFor(user, { clock: fixedClock("2026-11-17T23:00:00Z") });
    const saved = await evening.saveEntry({
      date: "2026-11-17", timezone: "UTC", tagIds: [], expectedUpdatedAt: null, scores: { ...noScores, happiness: 6 }, rawText: "Done.",
    });
    expect((await evening.getDay("2026-11-17", "UTC")).editable).toBe(true);

    const nextMorning = journalFor(user, { clock: fixedClock("2026-11-18T00:00:01Z") });
    const day = await nextMorning.getDay("2026-11-17", "UTC");
    expect(day).toMatchObject({ editable: false, entry: { id: saved.id, rawText: "Done." } });

    await expect(
      nextMorning.saveEntry({
        date: "2026-11-17", timezone: "UTC", tagIds: [], expectedUpdatedAt: saved.updatedAt, scores: noScores, rawText: "Edited late.",
      }),
    ).rejects.toMatchObject({ code: "day_not_editable" });
    expect((await nextMorning.getDay("2026-11-17", "UTC")).entry?.rawText).toBe("Done.");
  });

  it("rejects an ended Day beyond the backfill window that never had an Entry", async () => {
    const journal = journalFor(await signedInUser("ended-empty"), { clock: fixedClock("2026-11-18T09:00:00Z") });
    expect(await journal.getDay("2026-11-14", "UTC")).toMatchObject({ editable: false, backfillable: false });
    await expect(
      journal.saveEntry({ date: "2026-11-14", timezone: "UTC", tagIds: [], expectedUpdatedAt: null, scores: noScores, rawText: "Late." }),
    ).rejects.toMatchObject({ code: "day_not_editable" });
  });
});

describe("travelling", () => {
  it("keeps the local calendar date as the Day, and stores the timezone of the latest save", async () => {
    const user = await signedInUser("travel");
    // 17 Nov 22:00 in Sydney. Then a flight lands in Los Angeles, where it is still 17 Nov.
    const sydney = journalFor(user, { clock: fixedClock("2026-11-17T11:00:00Z") });
    const first = await sydney.saveEntry({
      date: "2026-11-17", timezone: "Australia/Sydney", tagIds: [], expectedUpdatedAt: null, scores: noScores, rawText: "Packing.",
    });
    expect(first.timezone).toBe("Australia/Sydney");

    const losAngeles = journalFor(user, { clock: fixedClock("2026-11-18T04:00:00Z") }); // 17 Nov 20:00 in LA
    const day = await losAngeles.getDay("2026-11-17", "America/Los_Angeles");
    expect(day).toMatchObject({ editable: true, entry: { id: first.id } });

    const updated = await losAngeles.saveEntry({
      date: "2026-11-17", timezone: "America/Los_Angeles", tagIds: [], expectedUpdatedAt: first.updatedAt, scores: noScores, rawText: "Landed.",
    });
    expect(updated).toMatchObject({ id: first.id, timezone: "America/Los_Angeles", rawText: "Landed." });
  });
});

describe("two devices", () => {
  it("the second device gets the first device's Entry, not a blank Day", async () => {
    const user = await signedInUser("two-devices");
    const phone = journalFor(user);
    const laptop = journalFor(user);
    const saved = await phone.saveEntry({
      date: "2026-11-17", timezone: "UTC", tagIds: [], expectedUpdatedAt: null, scores: { ...noScores, contentment: 7 }, rawText: "From the phone.",
    });

    const day = await laptop.getDay("2026-11-17", "UTC");
    expect(day.entry).toMatchObject({ id: saved.id, rawText: "From the phone.", scores: { contentment: 7 } });

    const edited = await laptop.saveEntry({
      date: "2026-11-17", timezone: "UTC", tagIds: [], expectedUpdatedAt: day.entry!.updatedAt, scores: { ...noScores, contentment: 7 }, rawText: "Edited on the laptop.",
    });
    expect(edited.id).toBe(saved.id);
  });

  it("a device that opened the Day before the other saved cannot overwrite it", async () => {
    const user = await signedInUser("stale-device");
    const phone = journalFor(user);
    const laptop = journalFor(user);
    const blankOnLaptop = await laptop.getDay("2026-11-17", "UTC");

    await phone.saveEntry({ date: "2026-11-17", timezone: "UTC", tagIds: [], expectedUpdatedAt: null, scores: noScores, rawText: "Phone wins." });

    await expect(
      laptop.saveEntry({
        date: "2026-11-17", timezone: "UTC", tagIds: [], expectedUpdatedAt: blankOnLaptop.entry?.updatedAt ?? null, scores: noScores, rawText: "Stale laptop.",
      }),
    ).rejects.toMatchObject({ code: "entry_changed" });
    expect((await laptop.getDay("2026-11-17", "UTC")).entry?.rawText).toBe("Phone wins.");
  });

  it("an edit based on an older version of the Entry is refused", async () => {
    const user = await signedInUser("stale-edit");
    const phone = journalFor(user);
    const laptop = journalFor(user);
    const first = await phone.saveEntry({ date: "2026-11-17", timezone: "UTC", tagIds: [], expectedUpdatedAt: null, scores: noScores, rawText: "v1" });
    await phone.saveEntry({ date: "2026-11-17", timezone: "UTC", tagIds: [], expectedUpdatedAt: first.updatedAt, scores: noScores, rawText: "v2" });

    await expect(
      laptop.saveEntry({ date: "2026-11-17", timezone: "UTC", tagIds: [], expectedUpdatedAt: first.updatedAt, scores: noScores, rawText: "v1 edit" }),
    ).rejects.toMatchObject({ code: "entry_changed" });
    expect((await laptop.getDay("2026-11-17", "UTC")).entry?.rawText).toBe("v2");
  });
});

describe("retried saves", () => {
  it("a save repeated after a dropped connection succeeds instead of reporting a conflict", async () => {
    const journal = journalFor(await signedInUser("retry"));
    const save = { date: "2026-11-17", timezone: "UTC", scores: { ...noScores, happiness: 5 }, rawText: "Sent twice." };

    const first = await journal.saveEntry({ ...save, tagIds: [], expectedUpdatedAt: null });
    const repeatedNew = await journal.saveEntry({ ...save, tagIds: [], expectedUpdatedAt: null });
    expect(repeatedNew.id).toBe(first.id);

    const edit = { ...save, rawText: "Edited, sent twice.", tagIds: [], expectedUpdatedAt: first.updatedAt };
    const edited = await journal.saveEntry(edit);
    const repeatedEdit = await journal.saveEntry(edit);
    expect(repeatedEdit).toMatchObject({ id: first.id, updatedAt: edited.updatedAt, rawText: "Edited, sent twice." });
  });
});
