import Link from "next/link";
import { Suspense } from "react";
import { journalForRequest } from "@/server/composition";
import { Nav } from "../_shared/nav";
import { Reminders } from "./reminders";
import { TagSettings } from "./tag-settings";
import { TidyUpSettings } from "./tidy-up-settings";

export default function SettingsPage() {
  return (
    <main className="screen">
      <Nav current="/settings" />
      <h1>Settings</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <ReminderSettings />
        <TidyUpChoice />
        <Tags />
      </Suspense>
      <section className="stack" aria-labelledby="export-heading">
        <h2 id="export-heading">Export</h2>
        <p className="muted">
          Your whole journal as a spreadsheet file (CSV): one row per Day, with your words, Scores, late flag and a
          column for each Tag.
        </p>
        <Link href="/settings/export" className="button">
          Download my journal
        </Link>
      </section>
    </main>
  );
}

async function ReminderSettings() {
  const journal = await journalForRequest();
  // Null until the push keys are set, which needs a redeploy on Vercel.
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null;
  return <Reminders settings={await journal.nudgeSettings()} vapidPublicKey={vapidPublicKey} />;
}

async function TidyUpChoice() {
  const journal = await journalForRequest();
  return <TidyUpSettings settings={await journal.journalSettings()} available={journal.aiAvailable()} />;
}

async function Tags() {
  const journal = await journalForRequest();
  const tags = await journal.listTags();
  // Remount the rows when a Tag changes, so each box shows what was saved.
  return <TagSettings key={JSON.stringify(tags)} tags={tags} />;
}
