export const SCORE_NAMES = ["happiness", "contentment", "productivity"] as const;
export type ScoreName = (typeof SCORE_NAMES)[number];

// null means Eddie left that Score unset.
export type Scores = Record<ScoreName, number | null>;

export type Tag = { id: string; name: string; isRetired: boolean };

export type Entry = {
  id: string;
  date: string; // the Day, as YYYY-MM-DD in Eddie's local calendar
  timezone: string;
  scores: Scores;
  rawText: string;
  journalVersion: string | null;
  isLate: boolean;
  tags: Tag[];
  createdAt: string;
  updatedAt: string;
};

// How much Tidy up may change (story 16a): spelling and punctuation only, or also small missing words.
export const PROOFREAD_MODES = ["punctuation", "small-words"] as const;
export type ProofreadMode = (typeof PROOFREAD_MODES)[number];

export type JournalSettings = { proofreadMode: ProofreadMode };

export const DEFAULT_JOURNAL_SETTINGS: JournalSettings = { proofreadMode: "punctuation" };

export type EntryInput = {
  date: string;
  timezone: string;
  scores: Scores;
  rawText: string;
  // Active Tags chosen for the Day. Retired Tags already on the Entry are kept regardless.
  tagIds: string[];
  // updatedAt of the Entry this edit started from, or null if there was none.
  // A mismatch means another device saved in between.
  expectedUpdatedAt: string | null;
};

export type JournalErrorCode =
  | "empty_entry"
  | "invalid_score"
  | "invalid_date"
  | "invalid_range"
  | "invalid_timezone"
  | "day_not_editable"
  | "invalid_tag"
  | "invalid_tag_name"
  | "tag_exists"
  | "entry_changed"
  | "invalid_reminder_time"
  | "invalid_device"
  | "no_entry"
  | "nothing_to_tidy"
  | "tidy_up_unavailable"
  | "tidy_up_failed"
  | "invalid_setting";

export class JournalError extends Error {
  constructor(
    readonly code: JournalErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "JournalError";
  }
}

export function validateEntryInput({ scores, rawText }: EntryInput) {
  for (const name of SCORE_NAMES) {
    const score = scores[name];
    if (score !== null && !(Number.isInteger(score) && score >= 1 && score <= 10)) {
      throw new JournalError("invalid_score", `${name} must be a whole number from 1 to 10.`);
    }
  }
  const hasScore = SCORE_NAMES.some((name) => scores[name] !== null);
  if (!hasScore && rawText.trim() === "") {
    throw new JournalError("empty_entry", "Write something or set a Score before saving.");
  }
}

export function normaliseTagName(name: string) {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (trimmed.length < 1 || trimmed.length > 40) {
    throw new JournalError("invalid_tag_name", "A Tag name needs 1 to 40 characters.");
  }
  return trimmed;
}
