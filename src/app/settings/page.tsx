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
    </main>
  );
}

async function Tags() {
  const journal = await journalForRequest();
  const tags = await journal.listTags();
  // Remount the rows when names change, so each rename box shows the saved name.
  return <TagSettings key={tags.map((t) => `${t.id}:${t.name}:${t.isRetired}`).join()} tags={tags} />;
}
