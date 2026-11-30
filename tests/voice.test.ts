import pg from "pg";
import { afterAll, describe, expect, it } from "vitest";
import { MAX_RECORDING_BYTES, withoutFillers } from "@/server/journal/speech";
import { fakeTranscriber } from "./support/fakes";
import { journalFor } from "./support/journal";
import { signedInUser, type TestUser } from "./support/users";

const recording = (bytes = 2_000, type = "audio/webm;codecs=opus") => new Blob([new Uint8Array(bytes)], { type });

describe("voice Entries", () => {
  it("turn a recording into words for the text box, without speech fillers", async () => {
    const transcriber = fakeTranscriber({ transcript: "Um, so today was, uh, pretty good. I went for a swim." });
    const journal = journalFor(await signedInUser("voice"), { transcriber });
    const audio = recording();
    expect(await journal.transcribe(audio)).toBe("So today was pretty good. I went for a swim.");
    expect(transcriber.received).toEqual([audio]);
  });

  it("save nothing: no Entry, and no new rows anywhere for the user", async () => {
    const user = await signedInUser("voice-nothing-saved");
    const journal = journalFor(user);
    const before = await rowsOwnedBy(user);
    await journal.transcribe(recording());
    expect(await rowsOwnedBy(user)).toEqual(before);
    expect((await journal.getDay("2026-11-17", "UTC")).entry).toBeNull();
  });

  it("refuse recordings that are empty, not audio, or too long", async () => {
    const transcriber = fakeTranscriber();
    const journal = journalFor(await signedInUser("voice-refused"), { transcriber });
    await expect(journal.transcribe(recording(0))).rejects.toMatchObject({ code: "invalid_recording" });
    await expect(journal.transcribe(recording(100, "text/plain"))).rejects.toMatchObject({ code: "invalid_recording" });
    await expect(journal.transcribe(recording(MAX_RECORDING_BYTES + 1))).rejects.toMatchObject({ code: "recording_too_long" });
    expect(transcriber.received).toEqual([]);
  });

  it("say so when speech-to-text fails, hears nothing, or isn't set up", async () => {
    const user = await signedInUser("voice-fails");
    const down = journalFor(user, { transcriber: fakeTranscriber({ failing: true }) });
    await expect(down.transcribe(recording())).rejects.toMatchObject({ code: "transcription_failed" });

    const silent = journalFor(user, { transcriber: fakeTranscriber({ transcript: "Um. Hmm." }) });
    await expect(silent.transcribe(recording())).rejects.toMatchObject({ code: "nothing_heard" });

    const none = journalFor(user, { transcriber: null });
    expect(none.voiceAvailable()).toBe(false);
    await expect(none.transcribe(recording())).rejects.toMatchObject({ code: "voice_unavailable" });
  });
});

describe("taking speech fillers out", () => {
  it("drops them with their commas and keeps sentences capitalised", () => {
    expect(withoutFillers("Um, so today was uh pretty good")).toBe("So today was pretty good");
    expect(withoutFillers("It was, ah, fine.")).toBe("It was fine.");
    expect(withoutFillers("Hmm. I dunno, it was good um.")).toBe("I dunno, it was good.");
    expect(withoutFillers("I went to the um, the pool")).toBe("I went to the the pool");
  });

  it("keeps real words, including like and you know, and line breaks", () => {
    expect(withoutFillers("It was like, you know, umbrella weather.\nUmm, then home.")).toBe(
      "It was like, you know, umbrella weather.\nThen home.",
    );
    expect(withoutFillers("Uh-huh, the drummer was great")).toBe("Uh-huh, the drummer was great");
  });
});

// Every row the user owns, in every table that records an owner.
async function rowsOwnedBy(user: TestUser) {
  const tables = await db.query<{ table_name: string }>(
    "select table_name from information_schema.columns where table_schema = 'public' and column_name = 'owner_id' order by table_name",
  );
  const counts: Record<string, number> = {};
  for (const { table_name } of tables.rows) {
    const { rows } = await db.query(`select count(*)::int as n from public.${table_name} where owner_id = $1`, [user.id]);
    counts[table_name] = rows[0].n;
  }
  return counts;
}

const db = new pg.Pool({ connectionString: process.env.LOCAL_DB_URL });
afterAll(() => db.end());
