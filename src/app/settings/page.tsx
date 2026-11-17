import { Suspense } from "react";
import { journalForRequest } from "@/server/composition";
import { Nav } from "../_shared/nav";
import { TagSettings } from "./tag-settings";

export default function SettingsPage() {
  return (
    <main className="screen">
      <Nav current="/settings" />
      <h1>Settings</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Tags />
      </Suspense>
      <section className="stack" aria-labelledby="export-heading">
        <h2 id="export-heading">Export</h2>
        <p className="muted">
          Your whole journal as a spreadsheet file (CSV): one row per Day, with your words, Scores, late flag and a
          column for each Tag.
        </p>
        {/* A plain link, so the browser handles the download. */}
        <a href="/settings/export" className="button" download>
          Download my journal
        </a>
      </section>
    </main>
  );
}

async function Tags() {
  const journal = await journalForRequest();
  const tags = await journal.listTags();
  // Remount the rows when names change, so each rename box shows the saved name.
  return <TagSettings key={tags.map((t) => `${t.id}:${t.name}:${t.isRetired}`).join()} tags={tags} />;
}
