import Link from "next/link";
import { formatDay } from "../_shared/format-day";
import { monthWeeks, type DayState } from "./calendar";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

const LABELS: Record<DayState, string> = {
  entry: "Entry",
  open: "today, no Entry yet",
  backfillable: "no Entry, add a late one",
  missed: "no Entry",
  inactive: "",
};

// One month of Day icons. `compact` is the small version used twelve times in the Year view.
export function MonthGrid({
  month,
  today,
  stateOf,
  lateDates,
  compact = false,
}: {
  month: string;
  today: string;
  stateOf: (date: string) => DayState;
  lateDates: Set<string>;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "month-grid compact" : "month-grid"}>
      {WEEKDAYS.map((letter, i) => (
        <span key={i} className="weekday" aria-hidden>
          {letter}
        </span>
      ))}
      {monthWeeks(month)
        .flat()
        .map((date, i) => {
          if (!date) return <span key={i} />;
          const state = stateOf(date);
          const className = `cal-day ${state}${date === today ? " today" : ""}`;
          const number = Number(date.slice(8));
          const label = LABELS[state]
            ? `${formatDay(date)}: ${state === "entry" && lateDates.has(date) ? "Entry, added late" : LABELS[state]}`
            : formatDay(date);
          const href = state === "entry" || state === "backfillable" ? `/history/${date}` : state === "open" ? "/" : null;
          return href ? (
            <Link key={date} href={href} className={className} aria-label={label}>
              {number}
            </Link>
          ) : (
            <span key={date} className={className} aria-label={label} role="img">
              {number}
            </span>
          );
        })}
    </div>
  );
}
