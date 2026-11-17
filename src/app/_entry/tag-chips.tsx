"use client";

import type { Tag } from "@/server/journal/entry";

type Props = {
  options: Tag[];
  selected: string[];
  disabled: boolean;
  onChange: (selected: string[]) => void;
};

// One-tap on/off Tags. Each chosen one is posted as a tagIds value.
export function TagChips({ options, selected, disabled, onChange }: Props) {
  if (!options.length) return null;
  return (
    <fieldset className="tags" disabled={disabled}>
      <legend>Tags</legend>
      <div className="chips">
        {options.map((tag) => {
          const on = selected.includes(tag.id);
          return (
            <button
              key={tag.id}
              type="button"
              className="chip"
              aria-pressed={on}
              onClick={() => onChange(on ? selected.filter((id) => id !== tag.id) : [...selected, tag.id])}
            >
              {tag.name}
            </button>
          );
        })}
      </div>
      {selected.map((id) => (
        <input key={id} type="hidden" name="tagIds" value={id} />
      ))}
    </fieldset>
  );
}
