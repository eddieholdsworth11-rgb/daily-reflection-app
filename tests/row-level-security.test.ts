import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/server/database.types";
import { journalFor, noScores } from "./support/journal";
import { signedInUser, type TestUser } from "./support/users";

const today = { date: "2026-11-17", timezone: "UTC" };
const newEntry = { ...today, tagIds: [], expectedUpdatedAt: null };

describe("each user's Entries are private to them", () => {
  let owner: TestUser;
  let stranger: TestUser;
  let ownersEntryId: string;

  beforeAll(async () => {
    [owner, stranger] = await Promise.all([signedInUser("owner"), signedInUser("stranger")]);
    const entry = await journalFor(owner).saveEntry({ ...newEntry, scores: { ...noScores, happiness: 8 }, rawText: "Private." });
    ownersEntryId = entry.id;
  });

  it("another user sees an empty Day, not the owner's Entry", async () => {
    const day = await journalFor(stranger).getDay(today.date, today.timezone);
    expect(day.entry).toBeNull();
    const { data } = await stranger.supabase.from("entries").select().eq("id", ownersEntryId);
    expect(data).toEqual([]);
  });

  it("another user's save for the same Day creates their own Entry and leaves the owner's alone", async () => {
    const theirs = await journalFor(stranger).saveEntry({ ...newEntry, scores: noScores, rawText: "Mine." });
    expect(theirs.id).not.toBe(ownersEntryId);
    const { entry } = await journalFor(owner).getDay(today.date, today.timezone);
    expect(entry).toMatchObject({ id: ownersEntryId, rawText: "Private." });
  });

  it("another user cannot edit the owner's Entry directly", async () => {
    const { data } = await stranger.supabase
      .from("entries")
      .update({ raw_text: "Overwritten" })
      .eq("id", ownersEntryId)
      .select();
    expect(data).toEqual([]);
    const { entry } = await journalFor(owner).getDay(today.date, today.timezone);
    expect(entry?.rawText).toBe("Private.");
  });

  it("another user cannot write an Entry in the owner's name", async () => {
    const { error } = await stranger.supabase
      .from("entries")
      .insert({ owner_id: owner.id, entry_date: "2026-11-16", timezone: "UTC", raw_text: "Forged" });
    expect(error?.message).toMatch(/row-level security/);
  });

  it("signed-out visitors can read nothing", async () => {
    const anon = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false } },
    );
    const { data, error } = await anon.from("entries").select();
    expect(data ?? []).toEqual([]);
    expect(error?.message ?? "").toMatch(/permission denied|^$/);
  });
});

// Guards the privacy rule for every table added later, not just Entries.
describe("database privacy rules", () => {
  it("every table in the public schema has row-level security switched on", async () => {
    const db = new pg.Client({ connectionString: process.env.LOCAL_DB_URL });
    await db.connect();
    try {
      const { rows } = await db.query<{ table_name: string }>(
        `select c.relname as table_name
           from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
      );
      expect(rows.map((r) => r.table_name)).toEqual([]);
    } finally {
      await db.end();
    }
  });
});
