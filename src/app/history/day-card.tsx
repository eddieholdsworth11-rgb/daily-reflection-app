import Link from "next/link";
import type { Entry } from "@/server/journal/entry";
import { formatDay } from "../_shared/format-day";
import { ScoresLine } from "../_shared/scores-line";
import { TagsLine } from "../_shared/tags-line";
import type { DayState } from "./calendar";

// One Day in the Week view or the search results.
export function DayCard({ date, entry, state }: { date: string; entry: Entry | null; state: DayState }) {
  if (entry) {
    return (
      <Link href={`/history/${date}`} className="day-row">
        <span className="day-date">
          {formatDay(date)}
          {entry.isLate && <span className="late"> · Late</span>}
        </span>
        <ScoresLine scores={entry.scores} />
        {entry.tags.length > 0 && <TagsLine tags={entry.tags} />}
        {entry.rawText && <span className="day-preview">{entry.rawText}</span>}
      </Link>
    );
  }
  return (
    <div className={`day-row gap ${state}`}>
      <span className="day-date">{formatDay(date)}</span>
      {state === "open" && <Link href="/">Write today&apos;s Entry</Link>}
      {state === "backfillable" && <Link href={`/history/${date}`}>Add a late Entry</Link>}
      {state === "missed" && <span className="muted">No Entry</span>}
    </div>
  );
}
