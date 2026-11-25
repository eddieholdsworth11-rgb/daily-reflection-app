"use client";

import { useState, useTransition } from "react";
import { tidyUpEntry } from "./actions";

type Props = {
  date: string;
  // The stored Journal version, or null if the Entry hasn't been tidied since its words last changed.
  journalVersion: string | null;
  // False when no AI provider is configured.
  available: boolean;
  // False while there are unsaved edits or no words: Tidy up works on the saved Raw text.
  ready: boolean;
};

// The opt-in proofread. The Raw text is never changed; the tidied copy is kept beside it.
export function TidyUp({ date, journalVersion, available, ready }: Props) {
  const [tidied, setTidied] = useState(journalVersion);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  if (tidied) {
    return (
      <section className="stack tidy" aria-labelledby={`journal-version-${date}`}>
        <h2 id={`journal-version-${date}`}>Journal version</h2>
        <p className="journal-text" data-testid="journal-version">{tidied}</p>
        <p className="muted">Tidied from your words, which are kept exactly as you wrote them.</p>
      </section>
    );
  }
  if (!available || !ready) return null;

  return (
    <div className="stack tidy">
      <div className="row">
        <button
          type="button"
          className="secondary"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setError("");
              const result = await tidyUpEntry(date).catch(() => null);
              if (result?.status === "tidied") setTidied(result.journalVersion);
              else setError(result?.message ?? "Couldn't tidy up right now. Check your signal and try again.");
            })
          }
        >
          {pending ? "Tidying up…" : "Tidy up"}
        </button>
        <span className="muted">Fixes spelling and punctuation. Your own words are kept.</span>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  );
}
