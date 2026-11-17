export const SCORE_NAMES = ["happiness", "contentment", "productivity"] as const;
export type ScoreName = (typeof SCORE_NAMES)[number];

// null means Eddie left that Score unset.
export type Scores = Record<ScoreName, number | null>;

export type Entry = {
  id: string;
  date: string; // the Day, as YYYY-MM-DD in Eddie's local calendar
  timezone: string;
  scores: Scores;
  rawText: string;
  journalVersion: string | null;
  isLate: boolean;
  createdAt: string;
  updatedAt: string;
};

export type EntryInput = {
  date: string;
  timezone: string;
  scores: Scores;
  rawText: string;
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
  | "entry_changed";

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
