import { timingSafeEqual } from "node:crypto";
import { nudgerForScheduler } from "@/server/composition";

// Called every five minutes by the Supabase scheduler (see the nudges migration).
// It proves itself with the shared CRON_SECRET instead of a signed-in session.
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !matches(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return Response.json({ error: "Not allowed" }, { status: 401 });
  }
  const nudger = nudgerForScheduler();
  if (!nudger) return Response.json({ error: "Push keys or the secret key are not set" }, { status: 503 });
  return Response.json(await nudger.sendDueNudges());
}

function matches(given: string, expected: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
