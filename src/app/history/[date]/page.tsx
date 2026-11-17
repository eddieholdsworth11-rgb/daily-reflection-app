import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { journalForRequest, requestTimezone } from "@/server/composition";
import { JournalError } from "@/server/journal/entry";
import { formatDay } from "../../_shared/format-day";
import { Nav } from "../../_shared/nav";
import { ScoresLine } from "../../_shared/scores-line";

export default function JournalPage({ params }: PageProps<"/history/[date]">) {
  return (
    <main className="screen">
      <Nav current="/history" />
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <JournalDay params={params} />
      </Suspense>
    </main>
  );
}

async function JournalDay({ params }: Pick<PageProps<"/history/[date]">, "params">) {
  const { date } = await params;
  const timezone = await requestTimezone();
  const journal = await journalForRequest();
  const day = await journal.getDay(date, timezone).catch((error) => {
    if (error instanceof JournalError && error.code === "invalid_date") notFound();
    throw error;
  });

  return (
    <article className="stack">
      <header>
        <h1>{formatDay(day.date)}</h1>
        {day.entry && <ScoresLine scores={day.entry.scores} />}
      </header>

      {!day.entry && <p className="muted">No Entry for this Day.</p>}

      {day.entry && (
        <>
          <section aria-labelledby="journal-version">
            <h2 id="journal-version">Journal version</h2>
            {day.entry.journalVersion ? (
              <p className="journal-text">{day.entry.journalVersion}</p>
            ) : (
              <p className="muted">Not written yet. The tidied-up version of your words will appear here.</p>
            )}
          </section>
          <section aria-labelledby="raw-text">
            <h2 id="raw-text">Your words</h2>
            {day.entry.rawText ? (
              <p className="journal-text">{day.entry.rawText}</p>
            ) : (
              <p className="muted">No text, Scores only.</p>
            )}
          </section>
        </>
      )}

      {day.editable && <Link href="/">Edit today&apos;s Entry</Link>}
      <Link href="/history">Back to History</Link>
    </article>
  );
}
