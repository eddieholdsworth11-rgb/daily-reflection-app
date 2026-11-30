import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { journalForRequest, requestTimezone } from "@/server/composition";
import { EntryForm } from "./_entry/entry-form";
import { formatDay } from "./_shared/format-day";
import { Nav } from "./_shared/nav";
import { TimezoneSync } from "./_shared/timezone-sync";
import { signOut } from "./sign-in/actions";

export default function Home() {
  return (
    <main className="screen">
      <Nav current="/" />
      <Suspense fallback={<h1>Today</h1>}>
        <TodayEntry />
      </Suspense>
      <Suspense fallback={null}>
        <SignedInAs />
      </Suspense>
    </main>
  );
}

async function TodayEntry() {
  const timezone = await requestTimezone();
  const journal = await journalForRequest();
  const { data } = await (await createClient()).auth.getClaims();
  const day = await journal.getDay(journal.today(timezone), timezone);
  const activeTags = (await journal.listTags()).filter((tag) => !tag.isRetired);
  const streak = await journal.streak(timezone);

  return (
    <>
      <TimezoneSync serverTimezone={timezone} />
      <header>
        <h1>Today</h1>
        <p className="muted">{formatDay(day.date)}</p>
      </header>
      <EntryForm
        mode="today"
        // Starts fresh for a new Day, or when another device saved a newer version.
        key={`${day.date}:${day.entry?.updatedAt ?? "new"}`}
        userId={data?.claims?.sub ?? ""}
        date={day.date}
        timezone={timezone}
        editable={day.editable}
        tagOptions={activeTags}
        streak={streak}
        aiAvailable={journal.aiAvailable()}
        voiceAvailable={journal.voiceAvailable()}
        initial={{
          updatedAt: day.entry?.updatedAt ?? "",
          rawText: day.entry?.rawText ?? "",
          scores: day.entry?.scores ?? { happiness: null, contentment: null, productivity: null },
          tagIds: day.entry?.tags.filter((tag) => !tag.isRetired).map((tag) => tag.id) ?? [],
          journalVersion: day.entry?.journalVersion ?? null,
        }}
      />
    </>
  );
}

async function SignedInAs() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email;
  return (
    <form action={signOut} className="stack">
      <p className="muted" data-testid="signed-in-as">
        Signed in as {email}
      </p>
      <button type="submit" className="secondary">Sign out</button>
    </form>
  );
}
