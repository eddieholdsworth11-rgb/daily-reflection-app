// Writes .env.local from `supabase status`. Local values only, not secrets; hosted ones live in Vercel.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import webpush from "web-push";

const status = JSON.parse(
  execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8" }),
);

const url = status.API_URL;
const publishableKey = status.PUBLISHABLE_KEY ?? status.ANON_KEY;
const mailpitUrl = status.MAILPIT_URL ?? status.INBUCKET_URL;
if (!url || !publishableKey) {
  console.error("Could not read the local Supabase URL and key. Is `npm run db:start` running?");
  process.exit(1);
}

const managed = {
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey,
  LOCAL_MAILPIT_URL: mailpitUrl ?? "http://127.0.0.1:54324",
  LOCAL_DB_URL: status.DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  // The local stack's secret key, for the scheduled nudge sender. Local only.
  SUPABASE_SECRET_KEY: status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
};

// Keep any other lines already in .env.local.
const path = ".env.local";
const existing = existsSync(path) ? readFileSync(path, "utf8").split("\n").filter(Boolean) : [];
const kept = existing.filter((line) => !Object.keys(managed).some((k) => line.startsWith(`${k}=`)));

// Throwaway push keys and scheduler secret for this machine, made once and then kept.
// The hosted app has its own, set in Vercel.
const has = (key) => existing.some((line) => line.startsWith(`${key}=`));
if (!has("VAPID_PRIVATE_KEY")) {
  const keys = webpush.generateVAPIDKeys();
  kept.push(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${keys.publicKey}`, `VAPID_PRIVATE_KEY=${keys.privateKey}`);
}
if (!has("VAPID_SUBJECT")) kept.push("VAPID_SUBJECT=mailto:nudges@localhost.invalid");
// Tidy up uses a local stand-in until you add a real ANTHROPIC_API_KEY (see src/server/ai/).
if (!has("LOCAL_FAKE_AI") && !existing.some((line) => /^ANTHROPIC_API_KEY=./.test(line))) kept.push("LOCAL_FAKE_AI=on");
if (!has("CRON_SECRET")) kept.push(`CRON_SECRET=${randomBytes(32).toString("hex")}`);

const lines = [...kept, ...Object.entries(managed).map(([k, v]) => `${k}=${v}`)];
writeFileSync(path, lines.join("\n") + "\n");
console.log(`Wrote local Supabase settings to ${path}`);
