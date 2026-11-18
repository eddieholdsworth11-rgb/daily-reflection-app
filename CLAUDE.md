# Daily Reflection App

A personal end-of-day journal for one user (Eddie). Installable web app on phone and laptop, Supabase backend.

## Read first
- `CONTEXT.md`: the domain glossary. Use its terms (Entry, Day, Score, Tag, Nudge, Backfill, Raw text, Journal version) in code, tests, commits and pull requests.
- `docs/SPEC.md`: version 1 spec. Its Priorities section overrides everything: (1) the Entry gets recorded every night with minimal friction, (2) it is a journal worth keeping, (3) the data supports later analysis.
- `docs/BRIEF.md`: background and decisions.
- `.scratch/v1/issues/`: the tickets, numbered in dependency order. Only start a ticket whose blockers are done.

## How to work
- One ticket per branch and per pull request. Reference the ticket number in the title.
- All behaviour is tested through the single server interface described in the spec, against a local Supabase instance, with AI and speech-to-text services faked. Test observable behaviour, not internals.
- A ticket is done only when every acceptance criterion is checked and tests pass.
- Never auto-merge. Eddie reviews and merges every pull request.
- Every pull request description has a **How it works** section: a plain-language explanation of the new parts and how they fit together, so Eddie understands the repository as it grows.
- Keep `docs/ARCHITECTURE.md` current. Update it in the same pull request whenever a change adds a folder, a service, a flow or a new way things fit together.
- CI (`.github/workflows/ci.yml`) must pass before a pull request is ready. Run the same checks locally first.
- Stop and ask Eddie before: choosing an AI provider, adding any third-party service, changing the schema in a way that loses data, or making a visual design decision not already set.

## Privacy rules (non-negotiable)
- Row-level security on every table; each row belongs to its owner only.
- No analytics, tracking or telemetry libraries.
- Never log Entry text. Never persist audio.
- Secrets live in environment variables and GitHub or Vercel secrets, never in the repository.

## Stack
See `docs/ARCHITECTURE.md` for how the pieces fit together.
- Next.js 16 (App Router, TypeScript) on Vercel. This Next.js version differs from older training data: check `node_modules/next/dist/docs/` before using an API (see `AGENTS.md`). Middleware is now `src/proxy.ts`. Cache Components is on, so anything reading cookies or the session must sit inside `<Suspense>`.
- Supabase for Postgres, auth and scheduled functions, through `@supabase/ssr`. Server code gets a client acting as the signed-in user from `src/lib/supabase/server.ts`.
- Sign-in: the email carries a magic link (to `/auth/confirm`) and a 6-digit code. The code is for the iPhone home-screen app, because links open in Safari, which has separate cookies. The email template is `supabase/templates/magic_link.html`; the hosted project needs the same template pasted into its dashboard.
- Tests: Vitest (`tests/`) for the server interface against local Supabase; Playwright (`e2e/`) for browser flows, on desktop Chrome and iPhone (WebKit). Tests read sign-in emails from the local Mailpit inbox.

## Commands
Prerequisites: Node 24 or later, and OrbStack or Docker Desktop running (local Supabase runs in containers).

```sh
npm install                  # install dependencies
npx playwright install chromium webkit   # once, for browser tests
npm run db:start             # start local Supabase (Studio at http://127.0.0.1:54323, test inbox at http://127.0.0.1:54324)
npm run env:local            # write .env.local from the local Supabase, plus throwaway local push keys (local values, not secrets)
npm run dev                  # dev server at http://localhost:3000 (use localhost, not 127.0.0.1: sign-in links point there)
npm test                     # Vitest against local Supabase
npm run test:e2e             # Playwright; starts the dev server if one is not running
CI=true npm run test:e2e     # Playwright against a production build, as CI runs it (includes service worker tests)
npm run lint                 # ESLint
npm run typecheck            # generate Next.js route types, then tsc
npm run build                # production build
npm run db:reset             # rebuild the local database from supabase/migrations
npm run db:push:hosted       # apply merged migrations to the hosted Supabase (Eddie runs this)
npm run db:types             # regenerate src/server/database.types.ts after changing a migration
npm run db:stop              # stop local Supabase
```

After changing `supabase/config.toml` or an email template, restart Supabase (`npm run db:stop && npm run db:start`).
After a migration is merged, apply it to the hosted project with `npm run db:push:hosted` (plain `supabase db push` only targets local) (see `docs/ARCHITECTURE.md`, Changing the database).
