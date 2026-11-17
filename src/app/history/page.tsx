import Link from "next/link";
import { Suspense } from "react";
import { journalForRequest, requestTimezone } from "@/server/composition";
import { addDays, assertDate } from "@/server/journal/day";
import { formatDay } from "../_shared/format-day";
import { Nav } from "../_shared/nav";
import { ScoresLine } from "../_shared/scores-line";
import { TagsLine } from "../_shared/tags-line";

const DAYS_PER_PAGE = 30;
// Search looks through the whole journal.
const JOURNAL_START = "2000-01-01";

export default function HistoryPage({ searchParams }: PageProps<"/history">) {
  return (
    <main className="screen">
      <Nav current="/history" />
      <h1>History</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <DayList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function DayList({ searchParams }: Pick<PageProps<"/history">, "searchParams">) {
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.trim() : "";
  const timezone = await requestTimezone();
  const journal = await journalForRequest();
  const today = journal.today(timezone);
  const until = isDate(params.until) ? params.until : today;
  const from = search ? JOURNAL_START : addDays(until, -(DAYS_PER_PAGE - 1));
  const { days, hasEarlier } = await journal.listDays({ from, to: until }, timezone, search);

  return (
    <>
      <form action="/history" className="search" role="search">
        <label className="field">
          <span>Search your Entries</span>
          <input name="q" type="search" defaultValue={search} />
        </label>
        <button type="submit" className="secondary">Search</button>
      </form>

      {search && (
        <p className="muted">
          {days.length === 0 ? "No Entries match" : `${days.length} matching ${days.length === 1 ? "Day" : "Days"}`} for
          &ldquo;{search}&rdquo;. <Link href="/history">Clear search</Link>
        </p>
      )}

      <ol className="day-list">
        {days.map(({ date, entry, backfillable }) => (
          <li key={date}>
            {entry ? (
              <Link href={`/history/${date}`} className="day-row">
                <span className="day-date">
                  {formatDay(date)}
                  {entry.isLate && <span className="late"> · Late</span>}
                </span>
                <ScoresLine scores={entry.scores} />
                {entry.tags.length > 0 && <TagsLine tags={entry.tags} />}
                {entry.rawText && <span className="day-preview">{entry.rawText}</span>}
              </Link>
            ) : (
              <div className="day-row gap">
                <span className="day-date">{formatDay(date)}</span>
                {backfillable ? (
                  <Link href={`/history/${date}`}>Add a late Entry</Link>
                ) : (
                  <span className="muted">No Entry</span>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>

      {!search && hasEarlier && (
        <Link href={`/history?until=${addDays(from, -1)}`} className="more">
          Show earlier Days
        </Link>
      )}
    </>
  );
}

function isDate(value: unknown): value is string {
  try {
    assertDate(String(value));
    return true;
  } catch {
    return false;
  }
}
