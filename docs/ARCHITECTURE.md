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
| `src/app/history/` | The History calendar (`page.tsx`, at `/history`; date maths in `calendar.ts`) and each Day's journal page (`[date]/page.tsx`, at `/history/2026-11-17`). The square brackets mean "any value here". |
| `src/app/scores/` | The Scores chart (`/scores`): the page, the chart drawn in SVG (`scores-chart.tsx`) and its plain maths (`chart.ts`). |
| `src/app/settings/` | The Settings screen (`/settings`): managing Tags now, the export download from ticket 08. |
| `src/app/_entry/` | Today's Entry screen: the form, the sliders and the server action Save calls. Folders starting with `_` are not web addresses. |
| `src/app/_shared/` | Small pieces used by several screens: telling the server the device's timezone, registering the service worker, formatting a Day. |
| `public/sw.js` | The service worker: keeps the app's code and the last Entry screen on the device (see below). Files in `public/` are served as they are. |
| `src/server/journal/` | The journal itself: the rules, the server interface and the database code. See below. |
| `src/server/ai/` | The AI behind Tidy up and Tag suggestions: the prompts, the models (`models.ts`), the Claude calls, and a local stand-in for when no key is set. |
| `src/server/speech/` | Speech-to-text for voice Entries: the Groq Whisper call, and a local stand-in for when no key is set. |
| `src/server/composition.ts` | Plugs the real services into the journal for each request. |
| `src/server/database.types.ts` | TypeScript types for the database tables, generated from the migrations by `npm run db:types`. Never edited by hand. |
| `src/lib/supabase/` | Creates a Supabase connection that acts as the signed-in user, for server code. |
| `supabase/config.toml` | Settings for the local Supabase (ports, sign-in rules, email templates). |
| `supabase/templates/` | The sign-in email. The hosted project needs the same template pasted into its dashboard. |
| `supabase/migrations/` | Database changes, applied in order. The first creates the Entry table. |
| `tests/` | Vitest tests: server behaviour against local Supabase. `tests/support/` holds shared helpers. |
| `e2e/` | Playwright tests: click through the real app in Chrome and iPhone WebKit. |
| `.github/workflows/ci.yml` | The CI pipeline (see below). |
| `scripts/` | Small developer scripts, such as writing `.env.local`. |
| `docs/decisions/` | Short records of design decisions and why they were made. |

## The server interface and its layers

Everything the app does with the journal goes through one interface, `createJournal` in `src/server/journal/journal.ts`. It has `getDay`, `saveEntry`, `listDays`, `exportCsv`, `streak`, `tidyUp`, and the Tag, reminder and Tidy up settings operations; `transcribe` joins it with voice entry (ticket 13). Screens and tests both call it, so tests check exactly what the app does.

```
 Screen (src/app/page.tsx, _entry/)
     │  calls getDay / saveEntry
     ▼
 Journal (journal/journal.ts)        the server interface
     │  uses rules from               entry.ts: what a valid Entry is
     │                                day.ts:   which calendar Day it is in a timezone
     │  talks to the outside only through ports (journal/ports.ts):
     ├── EntryRepository  ─► supabase-entry-repository.ts ─► Supabase, as the signed-in user
     ├── TagRepository    ─► supabase-tag-repository.ts   ─► Supabase, as the signed-in user
     ├── JournalSettingsRepository ─► supabase-journal-settings-repository.ts ─► Supabase
     ├── Clock            ─► the real clock (tests use a fixed one)
     ├── AiPipeline       ─► src/server/ai/anthropic-pipeline.ts ─► Claude Haiku (tests have a fake)
     └── Transcriber      ─► nothing yet (ticket 13); tests have a fake
```

- **The rules don't know about the database or the clock.** They take values in and give answers back, so they are easy to read and test.
- **Ports** are the shapes the journal needs from outside ("something that can find and save Entries", "something that tells the time"). `composition.ts` plugs in the real ones for each request; `tests/support/journal.ts` plugs in the test ones. Swapping local and hosted Supabase is only a matter of settings: the code is the same.
- **The database code is never faked.** It is tested against the real local Supabase, because row-level security lives in the database and only a real database can prove it works.
- Why this shape: `docs/decisions/0001-layered-server.md`.

## How saving an Entry works

```
1. Opening the app       page.tsx asks the journal for today's Day. "Today" is
                         worked out in the device's timezone, which the browser
                         stores in a `tz` cookie (set on the sign-in screen and
                         re-checked on every open).

2. Typing and sliding    The form keeps the text and Scores in the browser.
                         A slider starts as "Not set"; an unset Score is saved
                         as empty, never as a made-up middle value.

3. Save                  The form posts to saveTodayEntry (_entry/actions.ts),
                         which calls journal.saveEntry with the Day, the
                         timezone, and the version of the Entry the form started
                         from. The rules check it (some text or a Score; Scores
                         1 to 10; the Day is still today), then the repository
                         saves it.

4. The database          One row per owner per Day (a unique rule on owner and
                         date), so a second save updates the same row. Row-level
                         security means the row can only be read or changed by
                         the account that owns it. The latest save's timezone
                         is stored on the Entry.
```

### Two devices, and midnight

- **Versions.** Every Entry has an `updated_at` time that changes on each save. The form sends the one it started from (blank for a new Entry). The repository only updates the row if it still has that time, so a device holding an old copy cannot overwrite a newer save. It gets "changed on another device" instead and can load the latest version.
- **Coming back to the app.** When the app becomes visible again and has no unsaved edits, it re-fetches the Day, which picks up edits made elsewhere.
- **Midnight.** The form checks the device's clock every 15 seconds and whenever the app comes back into view. Once the local date has moved on, the Entry turns read-only, and its text stays visible. The server refuses saves for an ended Day too, so a device whose screen missed the moment cannot slip one through.
- **Travelling.** The Day is the calendar date where the device is. Landing in a timezone where it is still the same date keeps the same Entry editable.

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

### Drafts, no signal, and opening fast

```
 Typing / sliding ──► draft in this device's storage (localStorage), one per user per Day
                      written on every change, removed once that version is saved

 Reopening ──► the form loads the saved Entry, then lays today's draft on top
               ("Unsaved changes restored"). A draft for an ended Day is never put
               into today's form; it's listed separately, to view or discard.

 Save with no signal ──► Next.js's offline mode (experimental.useOffline in
               next.config.ts) holds the Save and retries it when the connection
               returns. Meanwhile the screen says it has not saved yet, and the
               draft keeps the words safe even if the app is closed.
```

- **Saves are safe to repeat.** If the signal drops after the server saved but before the answer arrived, the retry would look like a conflict. The journal sees that the stored Entry already matches what was sent and treats it as saved.
- **The service worker** (`public/sw.js`) is a small script the browser runs in the background, between the app and the network. It only runs in production builds.
  - **The app's code** (`/_next/static/…`) and icons are served from the device after the first visit. Their file names change whenever the code changes, so a cached copy is never out of date.
  - **The Entry screen** comes from the network when it answers within 3 seconds. Otherwise the last copy shown is used, and the draft is laid on top.
  - **The cached copy is deleted** whenever the sign-in screen is shown, because it holds the signed-in person's Entry.
- **What stays on the device:** unsaved drafts and the last Entry screen. Both are in the browser's own storage for this site, which other sites cannot read.

### History and search

- `listDays(range, timezone, searchText)` returns Days newest first, never past today, plus `firstEntryDate` (the earliest Entry in the whole journal).
- Without search, every Day in the range comes back, and a Day with no Entry is a gap (`entry: null`). At most 366 Days at a time, which fits a year.
- With search, it returns only the Days whose Raw text contains every word typed, ignoring case, across the whole journal. `%` and `_` are matched literally.
- History is a calendar with three views, chosen in the address: `/history?view=week|month|year&date=2026-11-17`. Month is the default. Each view asks `listDays` for exactly its week (Monday to Sunday), month or year.
- `calendar.ts` holds the date maths and nothing else, so it is unit-tested without a browser (`tests/calendar.test.ts`). `dayState` gives every Day one of five states, which the screen styles:
  - **entry**: has an Entry (filled, accent colour). Tapping opens the journal page.
  - **open**: today, not written yet. Tapping goes to the Entry screen.
  - **backfillable**: missed, but still inside the three-Day window (dashed ring). Tapping opens the late-Entry form.
  - **missed**: no Entry, between the first Entry and today (plain ring).
  - **inactive**: before the first Entry, or still to come (grey).
- The arrows step a whole week, month or year. Back only shows while there is something earlier (an Entry, or a Day that can still be backfilled); forward stops at today.
- Searching hides the calendar and lists the matching Days instead; **Clear search** brings it back. The search box is a plain form (`/history?q=…`), so it works before the page's scripts load.
- The journal page shows the Journal version above "Your words" (the Raw text). Until Eddie taps **Tidy up** (see below), it offers the button instead.

### Backfill

- **The rule** (`isInBackfillWindow` in `day.ts`, applied in `saveEntry`): a Day one to three back with no Entry can be given one Entry, stored with `is_late = true`. After that it is read-only like any past Day. Days further back, future Days and Days that already have an Entry are refused. "Three back" is counted in the device's timezone.
- `getDay` and `listDays` say which Days are `backfillable`. In History, those gaps show **Add a late Entry**, which opens that Day's page with the Entry form in backfill mode: no midnight lock, and the button reads **Save late Entry**. After saving, the page turns into the read-only journal page, marked **Added late**.
- A draft left over from one of those Days offers **Add it as a late Entry** on the Today screen. The draft carries over, because drafts are stored per Day.

### Tags

- **Tables** (`supabase/migrations/20261117010000_tags.sql`):
  - `tags`: each owner's list. A Tag has a name, unique per owner ignoring case, a `description` of what counts as it (up to 200 characters, shown only in Settings), and an `is_retired` flag. Tags are never deleted.
  - `entry_tags`: which Tags an Entry has, with a `source`: `manual`, or `proposed_confirmed` when Eddie tapped a suggested Tag.
  - Row-level security means a link can only join the owner's own Entry to the owner's own Tag.
- **Starter Tags.** A database trigger on new accounts calls `seed_starter_tags`, which creates the ten starter Tags with the descriptions tested in ticket 10 (both live in `private.starter_tags()`, migration `20261130000000_tag_descriptions.sql`). Existing accounts got those descriptions for any starter Tag still under its starter name.
- **Saving.** `saveEntry` takes the chosen `tagIds` and makes the Entry's Tags exactly those. Retired Tags already on the Entry are always kept, because the Entry screen no longer shows them as chips. A retired Tag is never newly added, and an id that isn't one of the owner's Tags is refused.
- **Screens.** The chips sit below the sliders. History and the journal page show each Entry's Tags, retired ones included. Settings adds, renames, describes, retires and brings back Tags.

### Tag suggestions

```
 Leave the text box ──► suggestTags (_entry/actions.ts) ──► journal.proposeTags(words)
   (or a recording's        1. sends the words and the active Tags, with their descriptions, to the AiPipeline
    words land)              2. keeps only ids of the user's own active Tags
                     ◄── ids ── chips show them dashed with a ✦ ── a tap turns one on
 Save ──► saveEntry(tagIds, proposedTagIds) ──► entry_tags.source = proposed_confirmed for tapped suggestions
```

- **When.** The Entry screen asks once Eddie finishes writing: when the text box loses focus (`use-tag-suggestions.ts`), and only if the words changed since the last ask. Saving never waits for it, and nothing is stored until Save. If the AI is down or slow, there are simply no suggestions.
- **Accept by tapping.** A suggested chip is dashed with a ✦ (and reads "(suggested)" to a screen reader). Tapping it turns it on like any chip. Untapped suggestions are never saved.
- **The AI** (`anthropic-pipeline.ts`) calls Claude Sonnet 5.5 with the Tag prompt (`tag-prompt.ts`), which lists each Tag's id, name and description, and asks for the ids as JSON. If Sonnet declines an Entry on safety grounds, Anthropic's server-side fallback retries it on its default substitute model. The local stand-in suggests a Tag when the words contain its name.

### Export

- `exportCsv()` builds the file with `journalToCsv` (`src/server/journal/csv.ts`). The columns are `date, timezone, happiness, contentment, productivity, is_late, raw_text, journal_version`, then one `tag: <name>` column per Tag, retired ones included. There is one row per Entry, oldest first.
- Unset Scores are empty cells. `is_late` and the Tag columns are 1 or 0.
- Text with commas, quotes or line breaks is quoted by the CSV standard (RFC 4180), so it comes back exactly as typed. Lines end with `\r\n`, and the file starts with a byte-order mark, so Excel reads it as UTF-8.
- Supabase's API returns at most 1,000 rows per request. The repository reads in pages (`allPages`) for the export and for search, so a long journal is never cut short.
- **Settings → Download my journal** opens the Export page (`/settings/export`), which has a Back link. Its **Download CSV file** link points at `/settings/export/download` (`route.ts`), which returns the file. Signed-out visitors are sent to sign-in like everywhere else.
- On a phone the installed app opens a downloaded file full-screen with no way back, so the download link is hidden on touch screens (`@media (pointer: coarse)`). The page shows a "Feature in progress" notice instead, until ticket 16 adds a phone-friendly export through the share sheet.

### Tidy up (the Journal version)

Tidy up is opt-in: the AI runs only when Eddie taps **Tidy up**, never on save. Saving never waits on it.

```
 Tap Tidy up ──► tidyUpEntry (_entry/actions.ts) ──► journal.tidyUp(date)
                   1. loads the saved Entry (it needs words)
                   2. reads the proofread mode from Settings (journal_settings)
                   3. sends the Raw text to the AiPipeline
                   4. checks the reply is still a proofread (proofread-check.ts)
                   5. stores it as journal_version, only if the Raw text hasn't changed meanwhile
```

- **The AI** (`src/server/ai/anthropic-pipeline.ts`) calls Claude Haiku 5.5 with the proofread prompt from ticket 10 (`proofread-prompt.ts`) and asks for its answer as JSON (structured output), so stray chat can't end up in the journal. The provider choice and its privacy terms are in `docs/decisions/0002-ai-providers.md`.
- **The key.** `ANTHROPIC_API_KEY` lives in Vercel (and optionally `.env.local`). Without it, Tidy up isn't offered. Locally, `npm run env:local` sets `LOCAL_FAKE_AI=on`, which plugs in a stand-in (`local-fake-pipeline.ts`) that only capitalises and adds a full stop, so browser tests never call the real AI. The stand-in is never used on Vercel.
- **The safety check.** A proofread barely changes the number of words. If the reply has many more or fewer words (a summary, a rewrite), it is thrown away and Eddie is told; nothing is stored.
- **Raw text is never touched.** Tidy up works on any Entry, even an ended Day, because it only adds the Journal version beside the words.
- **Editing the words clears the Journal version.** A database trigger (`entries_before_update`, migration `20261124000000_tidy_up.sql`) does it, so it can't be forgotten anywhere. The same trigger keeps `updated_at` (the Entry's version) unchanged when only the Journal version is written. Otherwise tidying would make an open Entry screen think another device had saved.
- **Never logged.** Errors log only what went wrong, never the text sent or received.
- **Settings → Tidy up** chooses "Punctuation and spelling only" (default) or "Also add small missing words" (`journal_settings`, one row per user, with row-level security).

### Voice Entries

```
 Record ──► MediaRecorder (record-button.tsx), audio held in the phone's memory
 Stop ────► transcribeRecording (_entry/actions.ts) ──► journal.transcribe(audio)
              1. refuses empty, non-audio or over-4 MB recordings (about ten minutes)
              2. sends the audio to the Transcriber (Groq's Whisper Turbo)
              3. takes the speech fillers out (speech.ts, withoutFillers)
          ◄── words ── added to the end of the text box, to check before Save
```

- **The audio is never stored.** It exists only in the phone's memory while recording, then in the memory of the one request that sends it to Groq, and is dropped when the words come back. Nothing writes it to a file, the database or a log. Groq keeps nothing with Zero Data Retention on (see `docs/decisions/0002-ai-providers.md`).
- **Nothing is saved until Save.** The words land in the text box, where the draft autosave keeps them on the device like typed words. So closing the app after the words arrive loses nothing. Tag suggestions are asked for as soon as they land.
- **Fillers.** Whisper is shown a hint made only of filler sounds ("Um, uh, hmm"), so it writes them as fillers instead of mishearing them as words. `withoutFillers` then takes them out, with the comma that came with them, and capitalises a sentence that began with one. Because the hint holds nothing else, a silent recording can't make up words.
- **Size.** The recorder records at 32 kbit/s and stops at ten minutes (about 2.4 MB). A recording goes up as one Server Action, whose size limit is raised to 4.4 MB in `next.config.ts`, inside Vercel's 4.5 MB limit for a request.
- **Formats.** iPhones record MP4 and Chrome WebM. Both are sent as recorded.
- **The key.** `GROQ_API_KEY` lives in Vercel (and optionally `.env.local`). Without it, the Record button isn't shown and typing works as always. Locally, `LOCAL_FAKE_AI=on` plugs in a stand-in (`local-fake-transcriber.ts`) that always hears "Um, this is what I said."
- **Tests.** Test browsers have no microphone, so `e2e/voice.spec.ts` gives the page one that plays a tone made in the browser. The app's real recording code runs on it in Chrome, and in iPhone WebKit on a Mac. Playwright's WebKit on Linux (CI's iPhone tests) can't record at all, so the recording tests skip there, and a separate test checks that a browser without recording hides the button and still saves typed Entries. A real iPhone and a real voice are checked by hand.

### Scores over time

```
 /scores?view=month&date=… ──► journal.scoreSeries(range or "all")
                                  reads only dates and the three Scores (scoresBetween), never the words
                             ──► chart.ts works out where each point sits and where lines break
                             ──► scores-chart.tsx draws it in SVG, at the screen's real width
```

- **Ranges.** Week, Month and Year use the History calendar's periods (`history/calendar.ts`), with ‹ › to step. All runs from the first Entry to today. The chart always spans the whole period, so a new week shows Monday to Sunday with only the Days so far filled in.
- **Gaps, not zeros.** A Day with no Entry, or with a Score left unset, breaks that Score's line (`scoreLines`). A Day with no neighbours shows as a dot. In a week every Day gets a dot; longer ranges only dot the Days on their own, so a phone screen doesn't fill with dots.
- **Drawn by hand.** No charting library. The three colours are CSS variables (`--series-happiness` and so on in `globals.css`), stepped separately for light and dark mode. They were checked apart for colour-blind readers, on both backgrounds, with the dataviz skill's palette checker.
- **Reading it.** The key gives each Score's average over the range. Hovering, or the arrow keys once the chart has focus, shows every Score for the nearest Day. **Show as a table** lists every value, and links each Day to its journal page.
- **Private.** It goes through the same signed-in connection as everything else, so row-level security keeps it to the user's own Entries. Nothing is sent anywhere else.

### The streak

- **The rules** (`src/server/journal/streak.ts`, plain logic tested in `tests/streak.test.ts`): the streak is the number of Days in a row with an Entry, ending today, or ending yesterday while today is still open (so it lasts until midnight). Late Entries count. It also gives the best run ever.
- **Winning it back.** If a missed Day still inside the three-Day backfill window would join the streak up with older Entries, `streak()` returns those Days. The Today screen then says "You missed Monday" with a link to its late-Entry form.
- **On screen** (`_entry/streak-line.tsx`): shown above the text box. After Save, it counts up straight away on the device, and at milestones (3, 7, 14, 21, 30, 50, 100 … days) says so.
- `journal.streak(timezone)` reads only the dates of Entries (`entryDates`), never their text.

### Nightly nudges

- **The rules** live in `src/server/journal/nudge.ts`, as plain logic with no database, so `tests/nudge.test.ts` checks every case in ticket 09. The nudge times are the reminder, then every 30 minutes up to 10:30pm, or only the reminder when repeats are off. A nudge is due once its time has come, until the next one is due (so a late scheduler run still sends it). It is never due once today has an Entry, and never twice.
- **Settings → Reminders** saves the time and the repeat switch (`nudge_settings`, one row per user, default 9pm with repeats on).
- **Turn on reminders on this device** asks the browser for permission, then for a *push subscription*: an address at the browser's push service (Apple's, for an iPhone) where the app can send this device a message. That address and its keys are stored in `push_subscriptions`, with the device's timezone. Each visit to Settings re-registers the device, which keeps its timezone current.
- **Sending:** every five minutes Supabase's scheduler (`pg_cron`) runs `private.request_nudges()`, which calls `POST /api/nudges` on the app with a shared secret (`CRON_SECRET`). The app's nudger (`src/server/journal/nudger.ts`) then does the following for each user with a device:
  - works out their local date and time, from the timezone of their newest Entry or device registration (so it follows travel);
  - checks for today's Entry and which nudges have gone out;
  - records the nudge in `nudges_sent` *before* sending, so two overlapping runs can never double-send;
  - pushes "How was your Day?" to every device.
- **Dead devices:** a device whose app was removed answers "gone", and is deleted.
- **What a nudge contains:** only that fixed text, never any Entry text.
- **Tapping a nudge:** the service worker (`public/sw.js`) shows the notification. Tapping it opens `/`, today's Entry, reusing the app's window if it is open. A newer nudge replaces the last one instead of piling up.
- **The secret key.** The sender acts for every user, so it uses the Supabase secret key (`SUPABASE_SECRET_KEY`), which skips row-level security. That key appears only in `nudgerForScheduler()` in `src/server/composition.ts`, and every query in `supabase-nudge-repository.ts` names its owner. Everything a signed-in user does still goes through row-level security. Users can read their own `nudges_sent` rows but never write them.
- **iPhone:** notifications only work in the installed app (added to the Home Screen), on iOS 16.4 or later. In Safari itself, Settings says so.
- **Locally:** `npm run env:local` makes throwaway push keys and a `CRON_SECRET` for your Mac. The scheduler runs locally too, but does nothing, because the Vault secrets below only exist on the hosted project.

#### Setting up nudges on the hosted app (once)

The keys never go in the repository or the chat.

1. **Database:** `npm run db:push:hosted`. This adds the three tables and the five-minute scheduler job.
2. **Push keys:** in the repository, run `npx web-push generate-vapid-keys`. It prints a public and a private key.
3. **Shared secret:** run `openssl rand -hex 32`.
4. **Vercel** → the project → Settings → Environment Variables. Add these for Production (and Preview, if you want previews to send):
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: the public key from step 2.
   - `VAPID_PRIVATE_KEY`: the private key from step 2.
   - `VAPID_SUBJECT`: `mailto:` and your email address. Push services use it to contact the sender if something goes wrong.
   - `CRON_SECRET`: the value from step 3.
   - `SUPABASE_SECRET_KEY`: Supabase dashboard → Project Settings → API Keys → Secret keys.

   Then redeploy, so the new values are built in.
5. **Supabase** → SQL Editor. Run these two lines, with your Vercel address and the step 3 value:
   ```sql
   select vault.create_secret('https://YOUR-APP.vercel.app/api/nudges', 'nudges_url');
   select vault.create_secret('THE-CRON-SECRET', 'cron_secret');
   ```
6. **Check it:**
   - On the iPhone, open the installed app → Settings → **Turn on reminders on this device** → allow → **Send a test reminder**.
   - Do the same on the laptop.
   - The scheduler's runs show in the Supabase dashboard under Integrations → Cron.

## Environments

| | Local (your Mac) | Hosted |
|---|---|---|
| App | `npm run dev` at http://localhost:3000 | Vercel |
| Supabase | Containers run by OrbStack (`npm run db:start`) | supabase.com project |
| Sign-in emails | Never sent: caught by the Mailpit test inbox at http://127.0.0.1:54324 | Sent by Supabase's email service |
| Settings | `.env.local`, written by `npm run env:local` (including throwaway push keys) | Vercel environment variables |
| AI and speech-to-text | Stand-ins (`LOCAL_FAKE_AI=on`) unless real keys are in `.env.local`; browser tests always use the stand-ins | Claude (`ANTHROPIC_API_KEY`) and Groq (`GROQ_API_KEY`) |
| Data | Throwaway; `npm run db:reset` wipes it | Eddie's real journal |
| Database changes | Applied by `npm run db:start` / `db:reset` | Applied with `npm run db:push:hosted` after a merge (see below) |

Local Supabase is many services (database, sign-in, API gateway, admin screen, test inbox), each packaged as a container. OrbStack is the program that runs those containers on the Mac.

## AI test set (ticket 10)
`scripts/ai-eval/` holds 20 made-up Entries with the Tags and words they should get (`cases.mjs`), and the runner (`run.mjs`). The runner imports the app's own prompts and models from `src/server/ai/`, so it always checks what ships.
- `npm run ai:eval` runs both jobs, the proofread (in both modes) and the Tag suggestions, on the models the app uses, 3 times per Entry. It prints how often the Tags and the kept words were exactly right, plus the cost. `-- --job tags --models sonnet,haiku --runs 1` compares or narrows it down. `-- --speech` checks speech-to-text using the Mac's voice and deletes the audio afterwards.
- It needs `ANTHROPIC_API_KEY` and `GROQ_API_KEY` in `.env.local`, and skips any model whose key is missing. Results go to `scripts/ai-eval/results/`, which git ignores. Never put real journal text in the cases.
- It is not part of CI: it costs money and calls outside services. Run it by hand whenever the prompt, the Tag descriptions or a model change. The current choice and scores are in `docs/decisions/0002-ai-providers.md`.

## Tests and CI

- **Vitest** (`tests/`) checks server behaviour through the journal interface, against a real local Supabase. Each test signs in fresh users (`tests/support/users.ts`) and builds the journal with a fixed clock (`tests/support/journal.ts`). Fakes for the AI and speech-to-text services are in `tests/support/fakes.ts`.
- **Day boundary tests** (`tests/day-boundary.test.ts`) save either side of midnight in six timezones, lock ended Days, and cover travel and two devices saving over each other. CI runs the server tests a second time with the server's own clock set to UTC+14, to catch code that uses the server's timezone instead of the device's.
- **Draft and offline tests** (`e2e/drafts.spec.ts`) restore a draft after reloading, clear it after saving, keep an ended Day's draft aside, save with the browser's network switched off and then back on, and open the app fully offline (production builds only, so CI runs it; locally use `CI=true npm run test:e2e`).
- **No flaky tests:** CI fails a run if a browser test only passed on its retry.
- **Privacy tests** (`tests/row-level-security.test.ts`) prove one user cannot see or change another's Entries, and check that every table in the database has row-level security switched on, so a future table without it fails CI.
- **Playwright** (`e2e/`) drives the real app in a browser, on desktop Chrome and on iPhone WebKit. It signs in by reading the email from Mailpit.
- Before any test runs, `tests/global-setup.ts` waits until local Supabase is sending our email template. Straight after starting, Supabase briefly still uses its default one.
- **CI** (`.github/workflows/ci.yml`) runs on every pull request and every push to `main`, with two jobs in parallel:
  - *Lint, types and build*: does the code compile and build?
  - *Tests against local Supabase*: starts Supabase inside the job (which applies every migration; it tries up to three times, as GitHub's machines sometimes have a port taken), lints the database, checks `database.types.ts` matches the migrations, then runs Vitest and Playwright (against a production build).

  If a run fails, the Playwright report is attached to it for 7 days. CI uses no secrets, because it never touches the hosted Supabase.

## Changing the database

1. Add a new file to `supabase/migrations/` (never edit one that has already been applied to the hosted project).
2. `npm run db:reset` to rebuild the local database from all migrations, then `npm run db:types` to regenerate the types.
3. Once the pull request is merged, apply it to the hosted project from your Mac: `npx supabase login` (once), `npx supabase link --project-ref pszvbfrdgddardtivwyg` (once), then `npm run db:push:hosted`. Without `--remote` (which that command adds), `supabase db push` only updates the local database. To preview first: `npx supabase db push --remote --dry-run`.
