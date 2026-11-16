# Architecture

How the Daily Reflection App fits together. This is the map to come back to when you lose the thread. It is updated in every pull request that changes how things fit together.

Terms follow `CONTEXT.md` (Entry, Day, Score, Tag, Nudge, Backfill, Raw text, Journal version).

## The big picture

```
 Phone (home-screen app)  ─┐
                           ├──►  Next.js app on Vercel  ──►  Supabase (hosted)
 Laptop (browser)         ─┘     pages + server code          Postgres database
                                                              sign-in (auth)
                                                              scheduled jobs (later)
```

- **The app** is one Next.js codebase. It serves the screens and also runs the server code (anything that talks to Supabase or, later, the AI and speech-to-text services). Server code runs on Vercel, never in the browser, so service keys stay private.
- **Supabase** stores the data, handles sign-in, and (from ticket 09) runs the scheduled job that sends Nudges.
- **The browser only ever holds** the public Supabase address and publishable key. What that key can reach is limited by row-level security (from ticket 02): every row belongs to its owner.

## Where things live

| Path | What it is |
|---|---|
| `src/app/` | Screens and web addresses. Each folder is an address: `sign-in/` is `/sign-in`, `auth/confirm/` is `/auth/confirm`. A `page.tsx` is a screen; a `route.ts` is an address that returns data or a redirect instead of a screen. |
| `src/app/layout.tsx` | The wrapper around every screen: page title, home-screen settings, icons. |
| `src/app/sign-in/` | The sign-in screen (`page.tsx`, `sign-in-form.tsx`) and the server code its form calls (`actions.ts`). |
| `src/app/auth/confirm/route.ts` | Where the link in the sign-in email lands. |
| `src/app/manifest.ts`, `src/app/icons/` | What makes the app installable: its name, start screen, full-screen mode and icons. |
| `src/proxy.ts` | Runs before every request. Refreshes the session and sends signed-out visitors to `/sign-in`. |
| `src/lib/supabase/` | Creates a Supabase connection that acts as the signed-in user, for server code. |
| `supabase/config.toml` | Settings for the local Supabase (ports, sign-in rules, email templates). |
| `supabase/templates/` | The sign-in email. The hosted project needs the same template pasted into its dashboard. |
| `supabase/migrations/` | Database changes, applied in order (from ticket 02). |
| `tests/` | Vitest tests: server behaviour against local Supabase. `tests/support/` holds shared helpers. |
| `e2e/` | Playwright tests: click through the real app in Chrome and iPhone WebKit. |
| `.github/workflows/ci.yml` | The CI pipeline (see below). |
| `scripts/` | Small developer scripts, such as writing `.env.local`. |

The single server interface from `docs/SPEC.md` (`getDay`, `saveEntry`, `listDays` and the rest) does not exist yet. Ticket 02 creates it, and this section will say where it lives.

## How sign-in works

```
1. Sign-in screen        Eddie types his email.
                         actions.ts asks Supabase to send a sign-in email.

2. Email                 Contains a link to /auth/confirm and a 6-digit code.

3a. Laptop: link         /auth/confirm checks the link with Supabase, which
                         creates a session. The session is saved as cookies,
                         and the browser is sent to the home screen.

3b. iPhone app: code     Tapping a link on iPhone opens Safari, which keeps its
                         cookies apart from the installed app. So Eddie types
                         the code into the app instead; actions.ts checks it
                         and saves the session the same way.

4. Every later visit     proxy.ts reads the session cookies. If the short-lived
                         access token has expired, it uses the long-lived
                         refresh token to get a new one. That is why Eddie
                         stays signed in night after night.
```

## Next.js things that differ from older guides

This project uses Next.js 16, which changed several things. `AGENTS.md` points AI tools at the bundled docs in `node_modules/next/dist/docs/`.
- **Middleware is now called Proxy** (`src/proxy.ts`).
- **Cache Components is on.** Screens are pre-built where possible so they open fast. Anything that depends on who is signed in is shown inside a `<Suspense>` block, which fills in once the server has checked the session.

## Environments

| | Local (your Mac) | Hosted |
|---|---|---|
| App | `npm run dev` at http://localhost:3000 | Vercel |
| Supabase | Containers run by OrbStack (`npm run db:start`) | supabase.com project |
| Sign-in emails | Never sent: caught by the Mailpit test inbox at http://127.0.0.1:54324 | Sent by Supabase's email service |
| Settings | `.env.local`, written by `npm run env:local` | Vercel environment variables |
| Data | Throwaway; `npm run db:reset` wipes it | Eddie's real journal |

Local Supabase is many services (database, sign-in, API gateway, admin screen, test inbox), each packaged as a container. OrbStack is the program that runs those containers on the Mac.

## Tests and CI

- **Vitest** (`tests/`) checks server behaviour against a real local Supabase. AI and speech-to-text will be replaced with fakes (from ticket 10).
- **Playwright** (`e2e/`) drives the real app in a browser, on desktop Chrome and on iPhone WebKit. It signs in by reading the email from Mailpit.
- Before any test runs, `tests/global-setup.ts` waits until local Supabase is sending our email template. Straight after starting, Supabase briefly still uses its default one.
- **CI** (`.github/workflows/ci.yml`) runs on every pull request and every push to `main`, with two jobs in parallel:
  - *Lint, types and build*: does the code compile and build?
  - *Tests against local Supabase*: starts Supabase inside the job, then runs Vitest and Playwright (against a production build).

  If a run fails, the Playwright report is attached to it for 7 days. CI uses no secrets, because it never touches the hosted Supabase.
