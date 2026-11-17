import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { journalForRequest, requestTimezone } from "@/server/composition";
import { EntryForm } from "./_entry/entry-form";
import { TimezoneSync } from "./_shared/timezone-sync";
import { signOut } from "./sign-in/actions";

export default function Home() {
  return (
    <main className="screen">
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
  const day = await journal.getDay(journal.today(timezone), timezone);
  const heading = new Intl.DateTimeFormat("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${day.date}T00:00:00Z`));

  return (
    <>
      <TimezoneSync serverTimezone={timezone} />
      <header>
        <h1>Today</h1>
        <p className="muted">{heading}</p>
      </header>
      <EntryForm
        // Starts fresh for a new Day, or when another device saved a newer version.
        key={`${day.date}:${day.entry?.updatedAt ?? "new"}`}
        date={day.date}
        timezone={timezone}
        editable={day.editable}
        initial={{
          updatedAt: day.entry?.updatedAt ?? "",
          rawText: day.entry?.rawText ?? "",
          scores: day.entry?.scores ?? { happiness: null, contentment: null, productivity: null },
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
