import { describe, expect, it } from "vitest";
import { fakeAiPipeline, fixedClock } from "./support/fakes";
import { journalFor, noScores } from "./support/journal";
import { signedInUser, type TestUser } from "./support/users";

const today = { date: "2026-11-17", timezone: "UTC" };
const newEntry = { ...today, scores: noScores, expectedUpdatedAt: null };

async function tagIds(user: TestUser, ...names: string[]) {
  const tags = await journalFor(user).listTags();
  return names.map((name) => tags.find((tag) => tag.name === name)!.id);
}

async function sources(user: TestUser, entryId: string) {
  const { data } = await user.supabase.from("entry_tags").select("source, tags(name)").eq("entry_id", entryId);
  return Object.fromEntries((data ?? []).map((row) => [row.tags!.name, row.source]));
}

describe("Tag descriptions", () => {
  it("starter Tags come with the descriptions tested in ticket 10", async () => {
    const tags = await journalFor(await signedInUser("tag-descriptions")).listTags();
    expect(tags.find((tag) => tag.name === "alcohol")?.description).toBe("The writer drank any alcohol today.");
    expect(tags.every((tag) => tag.description.length > 0)).toBe(true);
  });

  it("can be changed with the name, tidied of extra spaces, and are at most 200 characters", async () => {
    const user = await signedInUser("tag-describe");
    const journal = journalFor(user);
    const [reading] = await tagIds(user, "reading");
    const updated = await journal.updateTag(reading, { name: "books", description: "  Any book,   even  a short one. " });
    expect(updated).toMatchObject({ name: "books", description: "Any book, even a short one." });
    expect((await journal.listTags()).find((tag) => tag.id === reading)?.description).toBe("Any book, even a short one.");

    await expect(journal.updateTag(reading, { name: "books", description: "x".repeat(201) })).rejects.toMatchObject({
      code: "invalid_tag_description",
    });
    const added = await journal.addTag("cold swim");
    expect(added.description).toBe("");
  });
});

describe("Tag suggestions", () => {
  it("send the active Tags with their descriptions, never retired ones", async () => {
    const user = await signedInUser("propose-sends");
    const ai = fakeAiPipeline();
    const journal = journalFor(user, { ai });
    const [alcohol] = await tagIds(user, "alcohol");
    await journal.retireTag(alcohol);

    await journal.proposeTags("went for a run");
    const sent = ai.tagCalls[0].tags;
    expect(sent).toHaveLength(9);
    expect(sent.map((tag) => tag.id)).not.toContain(alcohol);
    expect(sent.find((tag) => tag.name === "outdoors")?.description).toContain("outside in nature");
    expect(ai.tagCalls[0].rawText).toBe("went for a run");
  });

  it("return only the user's own active Tags, once each", async () => {
    const user = await signedInUser("propose-filters");
    const [exercise, outdoors, alcohol] = await tagIds(user, "exercise", "outdoors", "alcohol");
    const stranger = await signedInUser("propose-stranger");
    const [strangersReading] = await tagIds(stranger, "reading");
    await journalFor(user).retireTag(alcohol);

    const proposals = [exercise, "made-up-id", outdoors, exercise, alcohol, strangersReading];
    const journal = journalFor(user, { ai: fakeAiPipeline({ proposals }) });
    expect(await journal.proposeTags("A swim at the beach.")).toEqual([exercise, outdoors]);
  });

  it("skip the AI when there are no words", async () => {
    const ai = fakeAiPipeline();
    const journal = journalFor(await signedInUser("propose-empty"), { ai });
    expect(await journal.proposeTags("   ")).toEqual([]);
    expect(ai.tagCalls).toEqual([]);
  });

  it("never run on save, so saving succeeds when the AI is down", async () => {
    const user = await signedInUser("propose-down");
    const ai = fakeAiPipeline({ failing: true });
    const journal = journalFor(user, { ai });
    await expect(journal.proposeTags("went for a run")).rejects.toMatchObject({ code: "tag_proposals_failed" });

    const saved = await journal.saveEntry({ ...newEntry, rawText: "went for a run", tagIds: await tagIds(user, "exercise") });
    expect(saved.tags.map((tag) => tag.name)).toEqual(["exercise"]);
    expect(ai.tagCalls).toHaveLength(1);
  });

  it("are unavailable without an AI provider", async () => {
    const journal = journalFor(await signedInUser("propose-no-ai"), { ai: null });
    expect(journal.aiAvailable()).toBe(false);
    await expect(journal.proposeTags("went for a run")).rejects.toMatchObject({ code: "tag_proposals_unavailable" });
  });
});

describe("where an Entry's Tags came from", () => {
  it("chosen suggestions are recorded as proposed and confirmed; the rest as added by hand", async () => {
    const user = await signedInUser("propose-source");
    const [exercise, outdoors, reading, alcohol] = await tagIds(user, "exercise", "outdoors", "reading", "alcohol");
    const journal = journalFor(user, { clock: fixedClock("2026-11-17T20:00:00Z") });

    // exercise and outdoors were suggested; outdoors and reading were chosen; alcohol was suggested but not chosen.
    const saved = await journal.saveEntry({
      ...newEntry,
      rawText: "Read in the park.",
      tagIds: [outdoors, reading],
      proposedTagIds: [exercise, outdoors, alcohol],
    });
    expect(saved.tags.map((tag) => tag.name)).toEqual(["reading", "outdoors"]);
    expect(await sources(user, saved.id)).toEqual({ reading: "manual", outdoors: "proposed_confirmed" });

    // Saving again keeps where each Tag came from; a newly added one is recorded on its own terms.
    const again = await journal.saveEntry({
      ...newEntry,
      expectedUpdatedAt: saved.updatedAt,
      rawText: "Read in the park, then a run.",
      tagIds: [outdoors, reading, exercise],
      proposedTagIds: [exercise],
    });
    expect(await sources(user, again.id)).toEqual({ reading: "manual", outdoors: "proposed_confirmed", exercise: "proposed_confirmed" });
  });
});
