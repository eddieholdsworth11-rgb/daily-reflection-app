import { describe, expect, it } from "vitest";
import { fakeAiPipeline, fixedClock } from "./support/fakes";
import { journalFor, noScores } from "./support/journal";
import { signedInUser } from "./support/users";

const today = { date: "2026-11-17", timezone: "UTC" };
const newEntry = { ...today, tagIds: [], expectedUpdatedAt: null, scores: noScores };

describe("Tidy up", () => {
  it("is opt-in: saving does not call the AI or write a Journal version", async () => {
    const ai = fakeAiPipeline();
    const journal = journalFor(await signedInUser("tidy-opt-in"), { ai });
    const saved = await journal.saveEntry({ ...newEntry, rawText: "went for a run" });
    expect(saved.journalVersion).toBeNull();
    expect(ai.calls).toEqual([]);
  });

  it("writes the Journal version beside the Raw text, which stays exactly as typed", async () => {
    const journal = journalFor(await signedInUser("tidy"));
    await journal.saveEntry({ ...newEntry, rawText: "went for a run  " });
    const tidied = await journal.tidyUp(today.date);
    expect(tidied).toMatchObject({ rawText: "went for a run  ", journalVersion: "Went for a run." });
    expect((await journal.getDay(today.date, today.timezone)).entry?.journalVersion).toBe("Went for a run.");
  });

  it("does not change the Entry's version, so an open Entry screen can still save", async () => {
    const journal = journalFor(await signedInUser("tidy-version"));
    const saved = await journal.saveEntry({ ...newEntry, rawText: "went for a run" });
    const tidied = await journal.tidyUp(today.date);
    expect(tidied.updatedAt).toBe(saved.updatedAt);
    const edited = await journal.saveEntry({ ...newEntry, expectedUpdatedAt: saved.updatedAt, rawText: "went for a long run" });
    expect(edited.rawText).toBe("went for a long run");
  });

  it("clears the Journal version when the words are edited, and keeps it when only Scores change", async () => {
    const journal = journalFor(await signedInUser("tidy-edit"));
    const saved = await journal.saveEntry({ ...newEntry, rawText: "went for a run" });
    await journal.tidyUp(today.date);

    const rescored = await journal.saveEntry({ ...newEntry, expectedUpdatedAt: saved.updatedAt, rawText: "went for a run", scores: { ...noScores, happiness: 7 } });
    expect(rescored.journalVersion).toBe("Went for a run.");

    const reworded = await journal.saveEntry({ ...newEntry, expectedUpdatedAt: rescored.updatedAt, rawText: "went for a swim", scores: rescored.scores });
    expect(reworded.journalVersion).toBeNull();
  });

  it("uses the proofread mode chosen in Settings", async () => {
    const user = await signedInUser("tidy-mode");
    const ai = fakeAiPipeline();
    const journal = journalFor(user, { ai });
    expect(await journal.journalSettings()).toEqual({ proofreadMode: "punctuation" });
    await journal.saveEntry({ ...newEntry, rawText: "went run" });

    await journal.tidyUp(today.date);
    await journal.saveJournalSettings({ proofreadMode: "small-words" });
    await journal.tidyUp(today.date);
    expect(ai.calls.map((call) => call.mode)).toEqual(["punctuation", "small-words"]);
    await expect(journal.saveJournalSettings({ proofreadMode: "rewrite" as never })).rejects.toMatchObject({ code: "invalid_setting" });
  });

  it("works on an ended Day, because the Raw text is not changed", async () => {
    const user = await signedInUser("tidy-ended");
    await journalFor(user).saveEntry({ ...newEntry, rawText: "quiet day" });
    const nextWeek = journalFor(user, { clock: fixedClock("2026-11-24T12:00:00Z") });
    expect((await nextWeek.tidyUp(today.date)).journalVersion).toBe("Quiet day.");
  });

  it("keeps the Entry saved and unchanged when the AI fails", async () => {
    const journal = journalFor(await signedInUser("tidy-fails"), { ai: fakeAiPipeline({ failing: true }) });
    await journal.saveEntry({ ...newEntry, rawText: "went for a run" });
    await expect(journal.tidyUp(today.date)).rejects.toMatchObject({ code: "tidy_up_failed" });
    expect((await journal.getDay(today.date, today.timezone)).entry).toMatchObject({ rawText: "went for a run", journalVersion: null });
  });

  it("refuses a reply that summarised or rewrote the words", async () => {
    const rawText = "Went for a long run along the river this morning and then spent most of the afternoon on the report.";
    const journal = journalFor(await signedInUser("tidy-summary"), { ai: fakeAiPipeline({ reply: "A run, then work." }) });
    await journal.saveEntry({ ...newEntry, rawText });
    await expect(journal.tidyUp(today.date)).rejects.toMatchObject({ code: "tidy_up_failed" });
    expect((await journal.getDay(today.date, today.timezone)).entry?.journalVersion).toBeNull();
  });

  it("allows removing speech fillers and adding a small word", async () => {
    const rawText = "um so I went to the shops and uh got bread";
    const reply = "So I went to the shops and I got bread.";
    const journal = journalFor(await signedInUser("tidy-fillers"), { ai: fakeAiPipeline({ reply }) });
    await journal.saveEntry({ ...newEntry, rawText });
    expect((await journal.tidyUp(today.date)).journalVersion).toBe(reply);
  });

  it("needs a saved Entry with words, and an AI provider", async () => {
    const user = await signedInUser("tidy-nothing");
    const journal = journalFor(user);
    await expect(journal.tidyUp(today.date)).rejects.toMatchObject({ code: "no_entry" });
    await journal.saveEntry({ ...newEntry, rawText: "", scores: { ...noScores, happiness: 5 } });
    await expect(journal.tidyUp(today.date)).rejects.toMatchObject({ code: "nothing_to_tidy" });

    const withoutAi = journalFor(user, { ai: null });
    expect(withoutAi.tidyUpAvailable()).toBe(false);
    await expect(withoutAi.tidyUp(today.date)).rejects.toMatchObject({ code: "tidy_up_unavailable" });
  });

  it("only tidies the signed-in user's own Entry", async () => {
    const owner = journalFor(await signedInUser("tidy-owner"));
    await owner.saveEntry({ ...newEntry, rawText: "private words" });
    const other = journalFor(await signedInUser("tidy-other"));
    await expect(other.tidyUp(today.date)).rejects.toMatchObject({ code: "no_entry" });
  });

  it("does not change what the export uses: the Raw text stays", async () => {
    const journal = journalFor(await signedInUser("tidy-export"));
    await journal.saveEntry({ ...newEntry, rawText: "went for a run" });
    await journal.tidyUp(today.date);
    const csv = await journal.exportCsv();
    expect(csv).toContain("went for a run");
    expect(csv).toContain("Went for a run.");
  });
});

describe("the streak through the journal", () => {
  it("counts Entries, including late ones", async () => {
    const user = await signedInUser("streak");
    const on = (date: string) => journalFor(user, { clock: fixedClock(`${date}T12:00:00Z`) });
    await on("2026-11-15").saveEntry({ ...newEntry, date: "2026-11-15", rawText: "one" });
    await on("2026-11-16").saveEntry({ ...newEntry, date: "2026-11-16", rawText: "two" });
    const tuesday = on("2026-11-18");
    expect(await tuesday.streak("UTC")).toMatchObject({ current: 0, best: 2, rescueDates: ["2026-11-17"], rescuable: 3 });

    await tuesday.saveEntry({ ...newEntry, date: "2026-11-17", rawText: "late one" });
    await tuesday.saveEntry({ ...newEntry, date: "2026-11-18", rawText: "today" });
    expect(await tuesday.streak("UTC")).toMatchObject({ current: 4, best: 4, todayDone: true, rescueDates: [] });
  });
});
