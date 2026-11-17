import type { Entry, Tag } from "./entry";

const FIXED_COLUMNS = [
  "date", "timezone", "happiness", "contentment", "productivity", "is_late", "raw_text", "journal_version",
];

// One row per Entry, oldest first, then one 0/1 column per Tag (retired ones included).
export function journalToCsv(entries: Entry[], tags: Tag[]): string {
  const header = [...FIXED_COLUMNS, ...tags.map((tag) => `tag: ${tag.name}`)];
  const rows = [...entries]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((entry) => {
      const tagged = new Set(entry.tags.map((tag) => tag.id));
      return [
        entry.date,
        entry.timezone,
        entry.scores.happiness,
        entry.scores.contentment,
        entry.scores.productivity,
        entry.isLate ? 1 : 0,
        entry.rawText,
        entry.journalVersion,
        ...tags.map((tag) => (tagged.has(tag.id) ? 1 : 0)),
      ];
    });
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

// RFC 4180: quote a cell holding a comma, quote or line break, and double its quotes.
function csvCell(value: string | number | null): string {
  if (value === null) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
