import Link from "next/link";
import { isMilestone, type Streak } from "@/server/journal/streak";
import { formatDay } from "../_shared/format-day";

const days = (n: number) => (n === 1 ? "1 day" : `${n} days`);

// The streak on the Today screen. savedToday is true once today's Entry exists, including a save
// made on this screen since it loaded, so the count moves on without reloading.
export function StreakLine({ streak, savedToday, justSaved }: { streak: Streak; savedToday: boolean; justSaved: boolean }) {
  const current = streak.todayDone || !savedToday ? streak.current : streak.current + 1;
  const best = Math.max(streak.best, current);

  let line: string;
  if (savedToday) line = `${days(current)} in a row`;
  else if (current > 0) line = `${days(current)} in a row. Save tonight to make it ${current + 1}.`;
  else line = best > 0 ? "Save tonight to start a new streak." : "Save tonight to start your streak.";

  return (
    <div className="stack streak" data-testid="streak">
      <p>
        <strong>{line}</strong>
        {best > current && <span className="muted"> · Best {days(best)}</span>}
      </p>
      {justSaved && !streak.todayDone && isMilestone(current) && (
        <p role="status" className="milestone">
          {current} days in a row. Nice work.
        </p>
      )}
      {streak.rescueDates.length > 0 && (
        <div className="notice" role="note">
          <p>
            You missed {streak.rescueDates.map(formatDay).join(" and ")}. Add{" "}
            {streak.rescueDates.length === 1 ? "a late Entry" : "late Entries"} to get back to a{" "}
            {streak.rescuable + (savedToday && !streak.todayDone ? 1 : 0)}-day streak.
          </p>
          <Link href={`/history/${streak.rescueDates[0]}`}>Add a late Entry</Link>
        </div>
      )}
    </div>
  );
}
