// Writes .env.local from `supabase status`. Local values only, not secrets; hosted ones live in Vercel.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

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
};

// Keep any other lines already in .env.local.
const path = ".env.local";
const kept = existsSync(path)
  ? readFileSync(path, "utf8")
      .split("\n")
      .filter((line) => line && !Object.keys(managed).some((k) => line.startsWith(`${k}=`)))
  : [];
const lines = [...kept, ...Object.entries(managed).map(([k, v]) => `${k}=${v}`)];
writeFileSync(path, lines.join("\n") + "\n");
console.log(`Wrote local Supabase settings to ${path}`);
