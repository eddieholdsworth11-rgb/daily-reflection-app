"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOffline } from "next/offline";
import { useActionState, useEffect, useState } from "react";
import { isInBackfillWindow } from "@/server/journal/day";
import { SCORE_NAMES, type Tag } from "@/server/journal/entry";
import type { Streak } from "@/server/journal/streak";
import { formatDay } from "../_shared/format-day";
import { saveTodayEntry, type SavedValues, type SaveState } from "./actions";
import { RecordButton } from "./record-button";
import { ScoreSlider } from "./score-slider";
import { StreakLine } from "./streak-line";
import { TagChips } from "./tag-chips";
import { TidyUp } from "./tidy-up";
import { useDayEnded } from "./use-day-ended";
import { useDraft } from "./use-draft";
import { useTagSuggestions } from "./use-tag-suggestions";

// One-line definitions from CONTEXT.md, so Happiness and Contentment stay distinct.
const SCORES = [
  { name: "happiness", label: "Happiness", definition: "How the Day felt, as a mood." },
  { name: "contentment", label: "Contentment", definition: "How settled and satisfied you feel about where your life is heading." },
  { name: "productivity", label: "Productivity", definition: "Output achieved against what you intended for the Day." },
] as const;

type Props = {
  // "today" locks at midnight; "backfill" is a one-off late Entry for a missed Day.
  mode: "today" | "backfill";
  userId: string;
  date: string;
  timezone: string;
  editable: boolean;
  // Active Tags, shown as chips.
  tagOptions: Tag[];
  // What the database holds for this Day; updatedAt is "" when there is no Entry yet.
  initial: SavedValues;
  // Today's screen shows the streak; a late Entry's form does not.
  streak?: Streak;
  // Whether an AI provider is configured, so Tidy up and Tag suggestions can be offered.
  aiAvailable?: boolean;
  // Whether speech-to-text is configured, so the Record button can be offered.
  voiceAvailable?: boolean;
};

const idle: SaveState = { status: "idle" };

export function EntryForm({
  mode,
  userId,
  date,
  timezone,
  editable,
  tagOptions,
  initial,
  streak,
  aiAvailable = false,
  voiceAvailable = false,
}: Props) {
  const router = useRouter();
  const offline = useOffline();
  const [state, action, pending] = useActionState(saveTodayEntry, idle);
  const [rawText, setRawText] = useState(initial.rawText);
  const [scores, setScores] = useState(initial.scores);
  const [tagIds, setTagIds] = useState(initial.tagIds);
  // A restored draft keeps the version it was edited from, so a newer save elsewhere is noticed.
  const [draftBase, setDraftBase] = useState<string | null>(null);

  const lastSaved = state.status === "saved" ? state.saved : initial;
  const base = state.status === "saved" ? state.saved.updatedAt : (draftBase ?? initial.updatedAt);
  const unsaved =
    rawText !== lastSaved.rawText ||
    SCORE_NAMES.some((name) => scores[name] !== lastSaved.scores[name]) ||
    !sameIds(tagIds, lastSaved.tagIds);

  const draft = useDraft({
    userId,
    date,
    rawText,
    scores,
    tagIds,
    base,
    unsaved,
    restore: (saved) => {
      setRawText(saved.rawText);
      setScores(saved.scores);
      // Drop any Tag retired since the draft was written.
      setTagIds(saved.tagIds.filter((id) => tagOptions.some((tag) => tag.id === id)));
      setDraftBase(saved.basedOn);
    },
  });

  const dayEnded = useDayEnded(date, timezone) && mode === "today";
  const locked = !editable || dayEnded || (state.status === "error" && state.code === "day_not_editable");
  const tagSuggestions = useTagSuggestions(aiAvailable && !locked);
  const changedElsewhere = state.status === "error" && state.code === "entry_changed";

  // A recording's words go at the end of the text box, as a new paragraph, for checking before Save.
  // The draft autosave keeps them from here on.
  function addSpokenWords(words: string) {
    const joined = rawText.trim() ? `${rawText.trimEnd()}\n\n${words}` : words;
    setRawText(joined);
    tagSuggestions.suggestFor(joined);
  }

  // A late Entry is saved once, then the page shows it as a read-only journal page.
  useEffect(() => {
    if (mode === "backfill" && state.status === "saved") router.refresh();
  }, [mode, state.status, router]);

  // Coming back to the app picks up edits made on another device, unless there are unsaved ones here.
  useEffect(() => {
    const refreshIfClean = () => {
      if (document.visibilityState === "visible" && !unsaved) router.refresh();
    };
    document.addEventListener("visibilitychange", refreshIfClean);
    return () => document.removeEventListener("visibilitychange", refreshIfClean);
  }, [unsaved, router]);

  return (
    <form action={action} className="stack">
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="timezone" value={timezone} />
      <input type="hidden" name="expectedUpdatedAt" value={base} />

      {mode === "today" && draft.leftOver.map((old) => (
        <div key={old.date} className="notice" role="note">
          <p>
            An unsaved draft from {formatDay(old.date)} is kept on this device. That Day has ended, so it
            was not added to today&apos;s Entry.
          </p>
          <details>
            <summary>Show it</summary>
            <p className="draft-text">{old.rawText || "(no text, Scores only)"}</p>
          </details>
          {isInBackfillWindow(old.date, date) && (
            <Link href={`/history/${old.date}`}>Add it as a late Entry</Link>
          )}
          <button type="button" className="link" onClick={() => draft.discard(old.date)}>
            Discard this draft
          </button>
        </div>
      ))}

      {streak && (
        <StreakLine streak={streak} savedToday={streak.todayDone || lastSaved.updatedAt !== ""} justSaved={state.status === "saved"} />
      )}

      {voiceAvailable && !locked && <RecordButton disabled={pending} onTranscribed={addSpokenWords} />}

      <label className="field">
        <span>How was your Day?</span>
        <textarea
          name="rawText"
          rows={6}
          value={rawText}
          readOnly={locked}
          onChange={(e) => setRawText(e.target.value)}
          onBlur={() => tagSuggestions.suggestFor(rawText)}
        />
      </label>
      {SCORES.map(({ name, label, definition }) => (
        <ScoreSlider
          key={name}
          name={name}
          label={label}
          definition={definition}
          value={scores[name]}
          disabled={locked}
          onChange={(value) => setScores((current) => ({ ...current, [name]: value }))}
        />
      ))}
      <TagChips
        options={tagOptions}
        selected={tagIds}
        suggested={tagSuggestions.suggested}
        offered={tagSuggestions.offered}
        disabled={locked}
        onChange={setTagIds}
      />

      {locked ? (
        <>
          <p role="alert">
            {mode === "today"
              ? "This Day ended at midnight, so its Entry is now read-only."
              : "This Day can no longer be backfilled."}
          </p>
          {mode === "today" ? (
            <button type="button" onClick={() => router.refresh()}>Start today&apos;s Entry</button>
          ) : (
            <Link href="/">Go to today</Link>
          )}
        </>
      ) : changedElsewhere ? (
        <>
          <p role="alert" className="error">
            This Entry was changed on another device. Load the latest version to keep editing; changes made here will be replaced.
          </p>
          <button
            type="button"
            onClick={() => {
              draft.discard(date);
              router.refresh();
            }}
          >
            Load the latest version
          </button>
        </>
      ) : (
        <>
          {offline && (
            <p role="alert" className="error">
              {pending
                ? "No signal, so this has not saved yet. It is kept on this device and will save when the connection is back."
                : "No signal. Your changes are kept on this device."}
            </p>
          )}
          {state.status === "error" && <p role="alert" className="error">{state.message}</p>}
          {draft.restored && !pending && <p className="muted">Unsaved changes restored. Tap Save to keep them.</p>}
          {state.status === "saved" && !unsaved && !pending && <p role="status" className="muted">Saved.</p>}
          <button type="submit" disabled={pending}>
            {pending ? (offline ? "Waiting for signal…" : "Saving…") : mode === "today" ? "Save" : "Save late Entry"}
          </button>
        </>
      )}

      {mode === "today" && !changedElsewhere && (
        <TidyUp
          // Starts again whenever a new version is saved, as changed words clear the Journal version.
          key={lastSaved.updatedAt}
          date={date}
          journalVersion={lastSaved.journalVersion}
          available={aiAvailable}
          ready={lastSaved.updatedAt !== "" && !unsaved && !pending && lastSaved.rawText.trim() !== ""}
        />
      )}
    </form>
  );
}

function sameIds(a: string[], b: string[]) {
  return a.length === b.length && a.every((id) => b.includes(id));
}
