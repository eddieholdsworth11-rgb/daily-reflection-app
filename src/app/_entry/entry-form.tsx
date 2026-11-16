"use client";

import { useActionState, useState } from "react";
import type { Scores } from "@/server/journal/entry";
import { saveTodayEntry, type SaveState } from "./actions";
import { ScoreSlider } from "./score-slider";

// One-line definitions from CONTEXT.md, so Happiness and Contentment stay distinct.
const SCORES = [
  { name: "happiness", label: "Happiness", definition: "How the Day felt, as a mood." },
  { name: "contentment", label: "Contentment", definition: "How settled and satisfied you feel about where your life is heading." },
  { name: "productivity", label: "Productivity", definition: "Output achieved against what you intended for the Day." },
] as const;

type Props = {
  date: string;
  timezone: string;
  initialText: string;
  initialScores: Scores;
};

const idle: SaveState = { status: "idle" };

export function EntryForm({ date, timezone, initialText, initialScores }: Props) {
  const [state, action, pending] = useActionState(saveTodayEntry, idle);
  const [rawText, setRawText] = useState(initialText);
  const [scores, setScores] = useState(initialScores);

  return (
    <form action={action} className="stack">
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="timezone" value={timezone} />
      <label className="field">
        <span>How was your Day?</span>
        <textarea name="rawText" rows={6} value={rawText} onChange={(e) => setRawText(e.target.value)} />
      </label>
      {SCORES.map(({ name, label, definition }) => (
        <ScoreSlider
          key={name}
          name={name}
          label={label}
          definition={definition}
          value={scores[name]}
          onChange={(value) => setScores((current) => ({ ...current, [name]: value }))}
        />
      ))}
      {state.status === "error" && <p role="alert" className="error">{state.message}</p>}
      {state.status === "saved" && !pending && <p role="status" className="muted">Saved.</p>}
      <button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}
