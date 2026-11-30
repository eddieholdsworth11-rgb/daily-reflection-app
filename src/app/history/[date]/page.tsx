import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { journalForRequest, requestTimezone } from "@/server/composition";
import { JournalError } from "@/server/journal/entry";
import { EntryForm } from "../../_entry/entry-form";
import { TidyUp } from "../../_entry/tidy-up";
import { formatDay } from "../../_shared/format-day";
import { Nav } from "../../_shared/nav";
import { ScoresLine } from "../../_shared/scores-line";
import { TagsLine } from "../../_shared/tags-line";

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
        {day.entry?.isLate && <p className="late">Added late</p>}
        {day.entry && <ScoresLine scores={day.entry.scores} />}
      </header>

      {!day.entry && !day.backfillable && <p className="muted">No Entry for this Day.</p>}
      {day.backfillable && <LateEntry date={day.date} timezone={timezone} />}
      {day.entry && day.entry.tags.length > 0 && <TagsLine tags={day.entry.tags} />}

      {day.entry && (
        <>
          <TidyUp
            date={day.date}
            journalVersion={day.entry.journalVersion}
            available={journal.aiAvailable()}
            ready={day.entry.rawText.trim() !== ""}
          />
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

async function LateEntry({ date, timezone }: { date: string; timezone: string }) {
  const { data } = await (await createClient()).auth.getClaims();
  const journal = await journalForRequest();
  const activeTags = (await journal.listTags()).filter((tag) => !tag.isRetired);
  return (
    <>
      <p>You missed this Day. You can add one Entry for it; it will be marked late, and can&apos;t be changed after.</p>
      <EntryForm
        mode="backfill"
        userId={data?.claims?.sub ?? ""}
        date={date}
        timezone={timezone}
        editable
        tagOptions={activeTags}
        aiAvailable={journal.aiAvailable()}
        voiceAvailable={journal.voiceAvailable()}
        initial={{
          updatedAt: "",
          rawText: "",
          scores: { happiness: null, contentment: null, productivity: null },
          tagIds: [],
          journalVersion: null,
        }}
      />
    </>
  );
}
