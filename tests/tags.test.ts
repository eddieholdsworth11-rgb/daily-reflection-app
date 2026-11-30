import { describe, expect, it } from "vitest";
import { fixedClock } from "./support/fakes";
import { journalFor, noScores } from "./support/journal";
import { signedInUser, type TestUser } from "./support/users";

const STARTER_TAGS = [
  "exercise", "reading", "deep work", "outside comfort zone", "social time",
  "good sleep", "outdoors", "alcohol", "screen-heavy day", "learning something",
];

function on(date: string, user: TestUser) {
  return journalFor(user, { clock: fixedClock(`${date}T12:00:00Z`) });
}

async function tagId(user: TestUser, name: string) {
  const tag = (await journalFor(user).listTags()).find((t) => t.name === name);
  if (!tag) throw new Error(`No Tag called ${name}`);
  return tag.id;
}

const save = (date: string, tagIds: string[], extra: { expectedUpdatedAt?: string | null; rawText?: string } = {}) => ({
  date, timezone: "UTC", scores: noScores, rawText: extra.rawText ?? "A Day.", tagIds,
  expectedUpdatedAt: extra.expectedUpdatedAt ?? null,
});

describe("Tags", () => {
  it("a new account starts with the ten starter Tags, all active", async () => {
    const tags = await journalFor(await signedInUser("starter-tags")).listTags();
    expect(tags.map((t) => t.name)).toEqual(STARTER_TAGS);
    expect(tags.every((t) => !t.isRetired)).toBe(true);
  });

  it("saving stores the chosen Tags with the Entry, recorded as added manually", async () => {
    const user = await signedInUser("save-tags");
    const ids = [await tagId(user, "reading"), await tagId(user, "exercise")];
    const entry = await on("2026-11-17", user).saveEntry(save("2026-11-17", ids));
    expect(entry.tags.map((t) => t.name)).toEqual(["exercise", "reading"]);

    const { data } = await user.supabase.from("entry_tags").select("source").eq("entry_id", entry.id);
    expect(data?.map((r) => r.source)).toEqual(["manual", "manual"]);
  });

  it("saving again replaces the Entry's Tags", async () => {
    const user = await signedInUser("replace-tags");
    const journal = on("2026-11-17", user);
    const first = await journal.saveEntry(save("2026-11-17", [await tagId(user, "reading"), await tagId(user, "alcohol")]));
    const second = await journal.saveEntry(
      save("2026-11-17", [await tagId(user, "reading"), await tagId(user, "outdoors")], { expectedUpdatedAt: first.updatedAt }),
    );
    expect(second.tags.map((t) => t.name)).toEqual(["reading", "outdoors"]);
    expect((await journal.getDay("2026-11-17", "UTC")).entry?.tags.map((t) => t.name)).toEqual(["reading", "outdoors"]);
  });

  it("retiring a Tag keeps it on past Entries", async () => {
    const user = await signedInUser("retire-tag");
    const alcohol = await tagId(user, "alcohol");
    await on("2026-11-16", user).saveEntry(save("2026-11-16", [alcohol]));
    await journalFor(user).retireTag(alcohol);

    const tags = await journalFor(user).listTags();
    expect(tags.at(-1)).toMatchObject({ name: "alcohol", isRetired: true });
    const past = await on("2026-11-17", user).getDay("2026-11-16", "UTC");
    expect(past.entry?.tags).toMatchObject([{ id: alcohol, name: "alcohol", isRetired: true }]);
    const { days } = await on("2026-11-17", user).listDays({ from: "2026-11-16", to: "2026-11-16" }, "UTC");
    expect(days[0].entry?.tags.map((t) => t.name)).toEqual(["alcohol"]);
  });

  it("re-saving today's Entry after retiring one of its Tags keeps that Tag on it", async () => {
    const user = await signedInUser("retire-today");
    const journal = on("2026-11-17", user);
    const [alcohol, reading] = [await tagId(user, "alcohol"), await tagId(user, "reading")];
    const first = await journal.saveEntry(save("2026-11-17", [alcohol, reading]));
    await journal.retireTag(alcohol);

    // The Entry screen no longer shows the retired chip, so it is not sent back.
    const second = await journal.saveEntry(save("2026-11-17", [reading], { expectedUpdatedAt: first.updatedAt }));
    expect(second.tags.map((t) => t.name).sort()).toEqual(["alcohol", "reading"]);
  });

  it("a retired Tag is not newly added to an Entry", async () => {
    const user = await signedInUser("retired-not-added");
    const alcohol = await tagId(user, "alcohol");
    await journalFor(user).retireTag(alcohol);
    const entry = await on("2026-11-17", user).saveEntry(save("2026-11-17", [alcohol]));
    expect(entry.tags).toEqual([]);
  });

  it("a restored Tag is a chip again", async () => {
    const user = await signedInUser("restore-tag");
    const journal = journalFor(user);
    const reading = await tagId(user, "reading");
    await journal.retireTag(reading);
    await journal.restoreTag(reading);
    expect((await journal.listTags()).find((t) => t.id === reading)?.isRetired).toBe(false);
  });

  it("adds and renames Tags, and the new name shows on past Entries", async () => {
    const user = await signedInUser("add-rename");
    const journal = journalFor(user);
    const added = await journal.addTag("  cold   swim ");
    expect(added).toMatchObject({ name: "cold swim", isRetired: false });
    expect((await journal.listTags()).at(-1)?.name).toBe("cold swim");

    await on("2026-11-16", user).saveEntry(save("2026-11-16", [added.id]));
    await journal.updateTag(added.id, { name: "sea swim", description: "" });
    const past = await on("2026-11-17", user).getDay("2026-11-16", "UTC");
    expect(past.entry?.tags.map((t) => t.name)).toEqual(["sea swim"]);
  });

  it("refuses duplicate and empty Tag names", async () => {
    const journal = journalFor(await signedInUser("bad-names"));
    await expect(journal.addTag("Reading")).rejects.toMatchObject({ code: "tag_exists" });
    await expect(journal.addTag("   ")).rejects.toMatchObject({ code: "invalid_tag_name" });
    await expect(journal.addTag("x".repeat(41))).rejects.toMatchObject({ code: "invalid_tag_name" });
    const outdoors = (await journal.listTags()).find((t) => t.name === "outdoors")!;
    await expect(journal.updateTag(outdoors.id, { name: "EXERCISE", description: "" })).rejects.toMatchObject({ code: "tag_exists" });
  });

  it("refuses Tag ids that are not the user's", async () => {
    const [owner, stranger] = await Promise.all([signedInUser("tag-owner"), signedInUser("tag-stranger")]);
    const ownersReading = await tagId(owner, "reading");
    await expect(on("2026-11-17", stranger).saveEntry(save("2026-11-17", [ownersReading]))).rejects.toMatchObject({
      code: "invalid_tag",
    });
    await expect(
      on("2026-11-17", stranger).saveEntry(save("2026-11-17", ["00000000-0000-0000-0000-000000000000"])),
    ).rejects.toMatchObject({ code: "invalid_tag" });
  });

  it("a repeated save with the same Tags succeeds", async () => {
    const user = await signedInUser("tag-retry");
    const journal = on("2026-11-17", user);
    const ids = [await tagId(user, "reading")];
    const first = await journal.saveEntry(save("2026-11-17", ids));
    expect((await journal.saveEntry(save("2026-11-17", ids))).id).toBe(first.id);
    await expect(journal.saveEntry(save("2026-11-17", []))).rejects.toMatchObject({ code: "entry_changed" });
  });
});

describe("Tags are private to their owner", () => {
  it("another user cannot see, use or attach the owner's Tags", async () => {
    const [owner, stranger] = await Promise.all([signedInUser("tags-rls-owner"), signedInUser("tags-rls-stranger")]);
    const ownersTag = await tagId(owner, "reading");
    const ownersEntry = await on("2026-11-17", owner).saveEntry(save("2026-11-17", [ownersTag]));
    const strangersEntry = await on("2026-11-17", stranger).saveEntry(save("2026-11-17", []));

    const { data: tags } = await stranger.supabase.from("tags").select().eq("id", ownersTag);
    expect(tags).toEqual([]);
    const { data: links } = await stranger.supabase.from("entry_tags").select().eq("entry_id", ownersEntry.id);
    expect(links).toEqual([]);

    // Neither the owner's Tag on the stranger's Entry, nor the stranger's Tag on the owner's Entry.
    const strangersTag = await tagId(stranger, "reading");
    for (const link of [
      { entry_id: strangersEntry.id, tag_id: ownersTag, source: "manual" },
      { entry_id: ownersEntry.id, tag_id: strangersTag, source: "manual" },
    ]) {
      const { error } = await stranger.supabase.from("entry_tags").insert(link);
      expect(error?.message).toMatch(/row-level security/);
    }
    const { data: renamed } = await stranger.supabase.from("tags").update({ name: "hacked" }).eq("id", ownersTag).select();
    expect(renamed).toEqual([]);
  });
});
