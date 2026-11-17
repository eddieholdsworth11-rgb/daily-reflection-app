// "Tuesday 17 November" for a YYYY-MM-DD Day.
export function formatDay(date: string) {
  return new Intl.DateTimeFormat("en-AU", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
