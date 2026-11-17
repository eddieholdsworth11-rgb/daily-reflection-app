import Link from "next/link";

// Opening the CSV straight from Settings trapped the installed iPhone app on a full-screen file
// with no way back, so the download now sits on its own page with a Back link.
export default function ExportPage() {
  return (
    <main className="screen">
      <Link href="/settings" className="back">
        ‹ Back to Settings
      </Link>
      <h1>Export</h1>

      <section className="in-progress" aria-labelledby="in-progress-heading">
        <HourglassIcon />
        <h2 id="in-progress-heading">Feature in progress</h2>
        <p className="muted">
          A phone-friendly way to export your journal is on the way: save it to Files, or send it to another app, from
          the share sheet.
        </p>
      </section>

      <section className="stack laptop-only" aria-labelledby="laptop-heading">
        <h2 id="laptop-heading">On a laptop</h2>
        <p className="muted">
          Your whole journal as a spreadsheet file (CSV): one row per Day, with your words, Scores, late flag and a
          column for each Tag.
        </p>
        {/* A plain link, so the browser handles the download. */}
        <a href="/settings/export/download" className="button" download>
          Download CSV file
        </a>
      </section>
    </main>
  );
}

function HourglassIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 2h12M6 22h12" />
      <path d="M7 2c0 5 5 6 5 10s-5 5-5 10M17 2c0 5-5 6-5 10s5 5 5 10" />
    </svg>
  );
}
