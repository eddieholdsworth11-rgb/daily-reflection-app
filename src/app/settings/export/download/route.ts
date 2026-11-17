import { journalForRequest, requestTimezone } from "@/server/composition";

// Downloads the whole journal as a CSV file.
export async function GET() {
  const journal = await journalForRequest();
  const csv = await journal.exportCsv();
  const today = journal.today(await requestTimezone());
  // The byte-order mark makes Excel read the file as UTF-8, so accents and emoji survive.
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="daily-reflection-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
