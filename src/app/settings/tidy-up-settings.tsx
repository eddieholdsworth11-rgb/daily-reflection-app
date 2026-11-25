"use client";

import { useActionState } from "react";
import type { JournalSettings } from "@/server/journal/entry";
import { saveTidyUpSettings } from "./actions";

const OPTIONS = [
  { value: "punctuation", label: "Punctuation and spelling only" },
  { value: "small-words", label: "Also add small missing words (such as “to” or “the”)" },
] as const;

export function TidyUpSettings({ settings, available }: { settings: JournalSettings; available: boolean }) {
  const [state, save, saving] = useActionState(saveTidyUpSettings, {});
  return (
    <section className="stack" aria-labelledby="tidy-up-heading">
      <h2 id="tidy-up-heading">Tidy up</h2>
      <p className="muted">
        Tap Tidy up under a saved Entry to get a proofread copy, the Journal version. It never summarises or rewords, and
        your own words are always kept as typed.
      </p>
      {!available && <p className="muted">Tidy up isn&apos;t set up on the server yet.</p>}
      <form action={save} className="stack">
        <fieldset className="tags">
          <legend>How much may it change?</legend>
          {OPTIONS.map(({ value, label }) => (
            <label key={value} className="check">
              <input type="radio" name="proofreadMode" value={value} defaultChecked={settings.proofreadMode === value} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <div className="row">
          <button type="submit" disabled={saving}>Save</button>
          {state.saved && !saving && <span role="status">Saved.</span>}
        </div>
        {state.error && <p className="error">{state.error}</p>}
      </form>
    </section>
  );
}
