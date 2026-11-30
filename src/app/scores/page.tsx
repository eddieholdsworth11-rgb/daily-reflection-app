import Link from "next/link";
import { Suspense } from "react";
import { journalForRequest, requestTimezone } from "@/server/composition";
import { SCORE_NAMES } from "@/server/journal/entry";
import type { ScoreSeries } from "@/server/journal/journal";
import { formatDay } from "../_shared/format-day";
import { Nav } from "../_shared/nav";
import { StepLink } from "../_shared/step-link";
import { isDate, shiftedDate, viewRange, viewTitle, VIEWS, type CalendarView } from "../history/calendar";
import { averages, SCORE_LABELS } from "./chart";
import { ScoresChart } from "./scores-chart";

// The History calendar's periods, plus the whole journal.
const SCORE_VIEWS = [...VIEWS, "all"] as const;
type ScoreView = (typeof SCORE_VIEWS)[number];
const VIEW_LABELS: Record<ScoreView, string> = { week: "Week", month: "Month", year: "Year", all: "All" };

function parseScoreView(value: unknown): ScoreView {
  return SCORE_VIEWS.find((view) => view === value) ?? "month";
}

export default function ScoresPage({ searchParams }: PageProps<"/scores">) {
  return (
    <main className="screen">
      <Nav current="/scores" />
      <h1>Scores</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Scores searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Scores({ searchParams }: Pick<PageProps<"/scores">, "searchParams">) {
  const params = await searchParams;
  const view = parseScoreView(params.view);
  const timezone = await requestTimezone();
  const journal = await journalForRequest();
  const today = journal.today(timezone);
  const date = isDate(params.date) ? params.date : today;
  const series = await journal.scoreSeries(view === "all" ? "all" : viewRange(view, date), timezone);
  const link = (toView: ScoreView, toDate: string) => `/scores?view=${toView}&date=${toDate}`;

  return (
    <section className="calendar" aria-label="Scores over time">
      <nav className="view-switch" aria-label="Range">
        {SCORE_VIEWS.map((option) => (
          <Link key={option} href={link(option, date)} aria-current={option === view ? "page" : undefined}>
            {VIEW_LABELS[option]}
          </Link>
        ))}
      </nav>
      {view === "all" ? (
        <div className="cal-title">
          <h2>All time</h2>
          <EntryCount series={series} />
        </div>
      ) : (
        <PeriodHeader view={view} date={date} today={today} series={series} link={link} />
      )}
      {/* The chart spans the whole period, even the Days still to come; all time ends today. */}
      <ScoresBody series={series} period={view === "all" ? series : viewRange(view, date)} />
    </section>
  );
}

function PeriodHeader({
  view,
  date,
  today,
  series,
  link,
}: {
  view: CalendarView;
  date: string;
  today: string;
  series: ScoreSeries;
  link: (view: ScoreView, date: string) => string;
}) {
  const range = viewRange(view, date);
  return (
    <div className="cal-header">
      <StepLink enabled={series.hasEarlier} href={link(view, shiftedDate(view, date, -1))} label={`Previous ${view}`} arrow="‹" />
      <div className="cal-title">
        <h2>{viewTitle(view, range)}</h2>
        <EntryCount series={series} />
      </div>
      <StepLink enabled={range.to < today} href={link(view, shiftedDate(view, date, 1))} label={`Next ${view}`} arrow="›" />
    </div>
  );
}

function EntryCount({ series }: { series: ScoreSeries }) {
  const count = series.days.length;
  return <span className="muted">{count === 1 ? "1 Entry" : `${count} Entries`}</span>;
}

function ScoresBody({ series, period }: { series: ScoreSeries; period: { from: string; to: string } }) {
  const scored = series.days.filter((day) => SCORE_NAMES.some((name) => day.scores[name] !== null));
  if (!scored.length) return <p className="muted">No Scores in this range yet. They appear here as you save Entries.</p>;
  const average = averages(scored);

  return (
    <>
      <ul className="chart-legend" aria-label="Key">
        {SCORE_NAMES.map((name) => (
          <li key={name}>
            <span className={`swatch series-${name}`} aria-hidden="true" />
            {SCORE_LABELS[name]}
            <span className="muted">{average[name] === null ? " · not set" : ` · average ${average[name]}`}</span>
          </li>
        ))}
      </ul>
      <ScoresChart from={period.from} to={period.to} days={scored} />
      <p className="muted chart-note">Breaks in a line are Days with no Entry, or with that Score left unset.</p>
      <details>
        <summary>Show as a table</summary>
        <table className="score-table">
          <thead>
            <tr>
              <th scope="col">Day</th>
              {SCORE_NAMES.map((name) => (
                <th key={name} scope="col">{SCORE_LABELS[name]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {scored.map((day) => (
              <tr key={day.date}>
                <th scope="row">
                  <Link href={`/history/${day.date}`}>{formatDay(day.date)}</Link>
                </th>
                {SCORE_NAMES.map((name) => (
                  <td key={name}>{day.scores[name] ?? "–"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
