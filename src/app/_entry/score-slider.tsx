"use client";

type Props = {
  name: string;
  label: string;
  definition: string;
  value: number | null;
  disabled?: boolean;
  onChange: (value: number | null) => void;
};

// A 1 to 10 slider that can also be left unset. The range input has no name,
// so only the hidden input's value (empty when unset) is posted.
export function ScoreSlider({ name, label, definition, value, disabled, onChange }: Props) {
  const id = `score-${name}`;
  return (
    <div className="score" data-unset={value === null || undefined}>
      <div className="score-heading">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{value ?? "Not set"}</output>
        {value !== null && !disabled && (
          <button type="button" className="link" onClick={() => onChange(null)} aria-label={`Clear ${label}`}>
            Clear
          </button>
        )}
      </div>
      <p className="muted score-definition" id={`${id}-definition`}>{definition}</p>
      <input
        id={id}
        type="range"
        min={1}
        max={10}
        step={1}
        value={value ?? 5}
        disabled={disabled}
        aria-describedby={`${id}-definition`}
        aria-valuetext={value === null ? "Not set" : String(value)}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
        // A tap on the middle of an unset slider does not change its value, so count it here.
        onClick={(e) => onChange(Number(e.currentTarget.value))}
      />
      <input type="hidden" name={name} value={value ?? ""} />
    </div>
  );
}
