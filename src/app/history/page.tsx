import Link from "next/link";
import { Suspense } from "react";
import { journalForRequest, requestTimezone } from "@/server/composition";
import { addDays, isInBackfillWindow } from "@/server/journal/day";
import type { ListedDay } from "@/server/journal/journal";
import { Nav } from "../_shared/nav";
import {
  dayState,
  isDate,
  monthName,
  parseView,
  shiftedDate,
  viewRange,
  viewTitle,
  VIEWS,
  type CalendarView,
} from "./calendar";
import { DayCard } from "./day-card";
import { MonthGrid } from "./month-grid";

// Search looks through the whole journal.
const JOURNAL_START = "2000-01-01";

const VIEW_LABELS: Record<CalendarView, string> = { week: "Week", month: "Month", year: "Year" };

export default function HistoryPage({ searchParams }: PageProps<"/history">) {
  return (
    <main className="screen">
      <Nav current="/history" />
      <h1>History</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <History searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function History({ searchParams }: Pick<PageProps<"/history">, "searchParams">) {
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.trim() : "";
  const view = parseView(params.view);
  const timezone = await requestTimezone();
  const journal = await journalForRequest();
  const today = journal.today(timezone);
  const date = isDate(params.date) ? params.date : today;

  return (
    <>
      <form action="/history" className="search" role="search">
        <label className="field">
          <span>Search your Entries</span>
          <input name="q" type="search" defaultValue={search} />
        </label>
        <button type="submit" className="secondary">Search</button>
      </form>
      {search ? (
        <SearchResults search={search} days={(await journal.listDays({ from: JOURNAL_START, to: today }, timezone, search)).days} />
      ) : (
        <Calendar view={view} date={date} today={today} {...await journal.listDays(viewRange(view, date), timezone)} />
      )}
    </>
  );
}

function SearchResults({ search, days }: { search: string; days: ListedDay[] }) {
  return (
    <>
      <p className="muted">
        {days.length === 0 ? "No Entries match" : `${days.length} matching ${days.length === 1 ? "Day" : "Days"}`} for
        &ldquo;{search}&rdquo;. <Link href="/history">Clear search</Link>
      </p>
      <ol className="day-list">
        {days.map(({ date, entry }) => (
          <li key={date}>
            <DayCard date={date} entry={entry} state="entry" />
          </li>
        ))}
      </ol>
    </>
  );
}

function Calendar({
  view,
  date,
  today,
  days,
  hasEarlier,
  firstEntryDate,
}: {
  view: CalendarView;
  date: string;
  today: string;
  days: ListedDay[];
  hasEarlier: boolean;
  firstEntryDate: string | null;
}) {
  const range = viewRange(view, date);
  const byDate = new Map(days.map((day) => [day.date, day]));
  const stateOf = (day: string) => {
    const listed = byDate.get(day);
    return dayState(day, { today, firstEntryDate, hasEntry: Boolean(listed?.entry), backfillable: Boolean(listed?.backfillable) });
  };
  const lateDates = new Set(days.filter((day) => day.entry?.isLate).map((day) => day.date));
  const entryCount = days.filter((day) => day.entry).length;
  // Going back is only useful while there is something to see: an earlier Entry, or a Day that can still be backfilled.
  const canGoBack = hasEarlier || isInBackfillWindow(addDays(range.from, -1), today);
  const canGoForward = range.to < today;
  const link = (toView: CalendarView, toDate: string) => `/history?view=${toView}&date=${toDate}`;

  return (
    <section className="calendar" aria-label="Calendar">
      <nav className="view-switch" aria-label="Calendar view">
        {VIEWS.map((option) => (
          <Link key={option} href={link(option, date)} aria-current={option === view ? "page" : undefined}>
            {VIEW_LABELS[option]}
          </Link>
        ))}
      </nav>

      <div className="cal-header">
        <StepLink enabled={canGoBack} href={link(view, shiftedDate(view, date, -1))} label={`Previous ${view}`} arrow="‹" />
        <div className="cal-title">
          <h2>{viewTitle(view, range)}</h2>
          <span className="muted">{entryCount === 1 ? "1 Entry" : `${entryCount} Entries`}</span>
        </div>
        <StepLink enabled={canGoForward} href={link(view, shiftedDate(view, date, 1))} label={`Next ${view}`} arrow="›" />
      </div>

      {view === "week" && (
        <ol className="day-list">
          {Array.from({ length: 7 }, (_, i) => addDays(range.from, i)).map((day) => (
            <li key={day}>
              <DayCard date={day} entry={byDate.get(day)?.entry ?? null} state={stateOf(day)} />
            </li>
          ))}
        </ol>
      )}

      {view === "month" && <MonthGrid month={range.from} today={today} stateOf={stateOf} lateDates={lateDates} />}

      {view === "year" && (
        <div className="year-grid">
          {Array.from({ length: 12 }, (_, i) => `${range.from.slice(0, 4)}-${String(i + 1).padStart(2, "0")}-01`).map((month) => (
            <div key={month} className="year-month">
              <Link href={link("month", month)} className="year-month-name">
                {monthName(month)}
              </Link>
              <MonthGrid month={month} today={today} stateOf={stateOf} lateDates={lateDates} compact />
            </div>
          ))}
        </div>
      )}

      {firstEntryDate === null && <p className="muted">Your Days will light up here once you save your first Entry.</p>}

      <ul className="cal-legend" aria-label="Key">
        <li>
          <span className="cal-day entry" aria-hidden /> Entry
        </li>
        <li>
          <span className="cal-day missed" aria-hidden /> No Entry
        </li>
        <li>
          <span className="cal-day backfillable" aria-hidden /> Can add late
        </li>
      </ul>
    </section>
  );
}

function StepLink({ enabled, href, label, arrow }: { enabled: boolean; href: string; label: string; arrow: string }) {
  return enabled ? (
    <Link href={href} className="cal-step" aria-label={label}>
      {arrow}
    </Link>
  ) : (
    <span className="cal-step" aria-hidden>
      {arrow}
    </span>
  );
}
