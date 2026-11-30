"use client";

import type { Tag } from "@/server/journal/entry";

type Props = {
  options: Tag[];
  selected: string[];
  // Tags the AI suggests from the words, shown dashed with a ✦ until tapped.
  suggested: string[];
  // Every Tag suggested on this screen. Chosen ones are posted as proposedTagIds, so the
  // Entry records them as proposed and confirmed.
  offered: string[];
  disabled: boolean;
  onChange: (selected: string[]) => void;
};

// One-tap on/off Tags. Each chosen one is posted as a tagIds value.
export function TagChips({ options, selected, suggested, offered, disabled, onChange }: Props) {
  if (!options.length) return null;
  const waiting = options.filter((tag) => suggested.includes(tag.id) && !selected.includes(tag.id));
  return (
    <fieldset className="tags" disabled={disabled}>
      <legend>Tags</legend>
      <div className="chips">
        {options.map((tag) => {
          const on = selected.includes(tag.id);
          const isSuggested = !on && suggested.includes(tag.id);
          return (
            <button
              key={tag.id}
              type="button"
              className="chip"
              aria-pressed={on}
              data-suggested={isSuggested || undefined}
              onClick={() => onChange(on ? selected.filter((id) => id !== tag.id) : [...selected, tag.id])}
            >
              {isSuggested && <span aria-hidden="true" className="suggested-mark">✦</span>}
              {tag.name}
              {isSuggested && <span className="visually-hidden"> (suggested)</span>}
            </button>
          );
        })}
      </div>
      {waiting.length > 0 && <p className="muted">✦ Suggested from what you wrote. Tap to add.</p>}
      {selected.map((id) => (
        <input key={id} type="hidden" name="tagIds" value={id} />
      ))}
      {selected
        .filter((id) => offered.includes(id))
        .map((id) => (
          <input key={id} type="hidden" name="proposedTagIds" value={id} />
        ))}
    </fieldset>
  );
}
