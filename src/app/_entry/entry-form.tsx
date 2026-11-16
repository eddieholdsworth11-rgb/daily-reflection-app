"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { SCORE_NAMES } from "@/server/journal/entry";
import { saveTodayEntry, type SavedValues, type SaveState } from "./actions";
import { ScoreSlider } from "./score-slider";
import { useDayEnded } from "./use-day-ended";

// One-line definitions from CONTEXT.md, so Happiness and Contentment stay distinct.
const SCORES = [
  { name: "happiness", label: "Happiness", definition: "How the Day felt, as a mood." },
  { name: "contentment", label: "Contentment", definition: "How settled and satisfied you feel about where your life is heading." },
  { name: "productivity", label: "Productivity", definition: "Output achieved against what you intended for the Day." },
] as const;

type Props = {
  date: string;
  timezone: string;
  editable: boolean;
  // What the database holds for this Day; updatedAt is "" when there is no Entry yet.
  initial: SavedValues;
};

const idle: SaveState = { status: "idle" };

export function EntryForm({ date, timezone, editable, initial }: Props) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveTodayEntry, idle);
  const [rawText, setRawText] = useState(initial.rawText);
  const [scores, setScores] = useState(initial.scores);

  const lastSaved = state.status === "saved" ? state.saved : initial;
  const unsaved =
    rawText !== lastSaved.rawText || SCORE_NAMES.some((name) => scores[name] !== lastSaved.scores[name]);
  const dayEnded = useDayEnded(date, timezone);
  const locked = !editable || dayEnded || (state.status === "error" && state.code === "day_not_editable");
  const changedElsewhere = state.status === "error" && state.code === "entry_changed";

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
      <input type="hidden" name="expectedUpdatedAt" value={lastSaved.updatedAt} />
      <label className="field">
        <span>How was your Day?</span>
        <textarea
          name="rawText"
          rows={6}
          value={rawText}
          readOnly={locked}
          onChange={(e) => setRawText(e.target.value)}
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

      {locked ? (
        <>
          <p role="alert">This Day ended at midnight, so its Entry is now read-only.</p>
          <button type="button" onClick={() => router.refresh()}>Start today&apos;s Entry</button>
        </>
      ) : changedElsewhere ? (
        <>
          <p role="alert" className="error">
            This Entry was changed on another device. Load the latest version to keep editing; changes made here will be replaced.
          </p>
          <button type="button" onClick={() => router.refresh()}>Load the latest version</button>
        </>
      ) : (
        <>
          {state.status === "error" && <p role="alert" className="error">{state.message}</p>}
          {state.status === "saved" && !unsaved && !pending && <p role="status" className="muted">Saved.</p>}
          <button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </button>
        </>
      )}
    </form>
  );
}
