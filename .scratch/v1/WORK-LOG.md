# Work log

What Claude did while Eddie was away, newest last. Skim this to pick up where things stand.

## 2026-11-17 (Eddie away for a few hours)

Asked: write manual acceptance tests, tidy the branches and repository, then work through tickets that don't need Eddie's input. Keep a record here.

- **Tidy-up.** PR #7 (ticket 04) was merged. Deleted its local branch. GitHub and the Mac now only have `main`. Nothing else needed removing: no scaffold leftovers, and generated files are ignored.
- **Acceptance tests.** `docs/ACCEPTANCE-TESTS.md` has hand checks for tickets 01 to 04, to run on the phone and laptop. New tickets add their own sections.
- **Which tickets can go ahead without Eddie:**
  - 05 History and search, 06 Backfill, 07 Tags, 08 Export: yes.
  - 09 Nudges: no. It needs push keys entered by Eddie, a scheduled job on the hosted Supabase, and checking on his iPhone.
  - 10 to 13: no. They need Eddie to choose the AI and speech-to-text providers.
- **Ticket 05, History and search: PR #8**, based on main.
  - `/history` lists Days newest first, with gaps for missed Days. Search matches every word you type. Each Day opens as a journal page with a Journal version slot.
  - 42 server tests and 60 browser runs pass locally.
  - Design calls made without asking, all easy to change: the Today · History text bar at the top, the list layout, and Journal version shown above your words.
- **Stacking.** Ticket 06 needs the History list from 05, and 07 and 08 build on both. So each next ticket branches from the one before: 06 from 05, 07 from 06, 08 from 07. **Merge them in order (#8 first).** After each squash merge, Claude moves the next branch onto main.
- **Ticket 06, Backfill: PR #9**, stacked on #8.
  - History gaps one to three Days back offer **Add a late Entry**. It saves once, marked late, then turns read-only.
  - A draft left over from one of those Days can be rescued as a late Entry.
  - 50 server tests and 64 browser runs pass.
  - Two older tests that assumed "no backfill yet" were updated.
- **Ticket 07, Tags: PR #10**, stacked on #9.
  - Tag chips below the sliders, and a new Settings screen to add, rename, retire and bring back Tags.
  - Retired Tags stay on past Days. Ten starter Tags are seeded for every account.
  - 62 server tests and 68 browser runs pass.
  - ⚠️ **Database change.** Run `npm run db:push:hosted` to apply it. It only adds tables, so it's safe to run *before* merging, which avoids the live app breaking between deploy and push. I didn't run it, because it changes your real database.
- **Ticket 08, Export: PR #11**, stacked on #10.
  - **Settings → Download my journal** gives a CSV: one row per Entry, a 0/1 column per Tag including retired ones, and text escaped so it round-trips exactly.
  - Found and fixed a silent limit before it bit: Supabase's API returns at most 1,000 rows per request, so a long journal would have been cut short. Export and search now read in pages. A test checks 1,005 Entries.
  - 68 server tests and 72 browser runs pass.
- **CI** passes on all four PRs (#8 to #11).
- **Acceptance tests** for 05 to 08 were added to `docs/ACCEPTANCE-TESTS.md`.

## Where things stand

**What to do when you're back, in order:**
1. Merge **#12** (this checklist and log) whenever you like. It touches nothing else.
2. Merge **#8**, then tell Claude. Claude moves #9 onto main and checks CI is green. Then merge #9, and repeat for #10 and #11. Each squash merge is one commit on main.
3. **Before or right after merging #10**, run `npm run db:push:hosted` for the Tags tables. Before is safer, because the change only adds tables.
4. Work through `docs/ACCEPTANCE-TESTS.md` on the phone and laptop, and note anything that feels off.

**Design calls made without asking.** Plain and in the existing style; tell Claude to change any:
- The Today · History · Settings text bar.
- The History list layout, with "No Entry" rows on one line.
- Journal version shown above "Your words" on a Day's page.
- Outlined Tag chips that fill in when on.
- Settings as a list of rename boxes with Retire links.
- CSV headings in lower case, with Tag columns prefixed `tag: `.

**Blocked on Eddie:**
- **09 Nudges**:
  - Needs a pair of web-push keys (VAPID), which Eddie generates and stores in Vercel.
  - Needs a decision on what triggers the every-few-minutes check: a Supabase scheduled job (pg_cron) calling the app, or Vercel Cron. Vercel's free plan only allows daily cron jobs, so it's likely Supabase.
  - Needs a real iPhone test with notifications allowed.
- **10 AI provider**: CLAUDE.md says Eddie chooses. The provider must not train on his data, and he decides the cost.
- **11 to 13** follow from 10. 13 (voice) also needs a speech-to-text provider choice.

**Open questions** for later (nothing is broken):
- History search only looks at Raw text. Once Journal versions exist (ticket 11), should search cover them too?
- The Entry screen is getting long, with ten chips below the sliders. When voice arrives (ticket 13), the spec wants the record button most prominent, which is a layout to agree on then.

## 17 November 2026, evening
- Merged in order: #8–#11 (tickets 05–08), #12 (this log and the acceptance checklist), #13 (ticket 14, History calendar).
- Eddie ran `npm run db:push:hosted` for Tags (from the 07 branch; on main it had nothing to push yet).
- One CI run on main failed while starting the test database on GitHub's machine (a port already taken there). Re-ran it and it passed; no code change.
- Bug from Eddie: in the installed iPhone app, **Download my journal** opened the CSV full-screen with no way back. Fixed in the export page PR (ticket 16 is the full phone-friendly export, not started).

## 18 November 2026, overnight: ticket 09 (nightly nudges)
- Merged before this: #14 (Export page with a Back link). Export through the share sheet (ticket 16) is parked: not needed for the MVP.
- Built ticket 09 on branch `09-nightly-nudges`, in its own PR. The spec already chose the scheduler: Supabase's own, every 5 minutes, calling the app at `/api/nudges` with a shared secret.
- New library: `web-push` 3.6.7, which formats and signs push messages. It is a library, not a service; messages go through each browser's own push service, as all web notifications do. Version 4.0.0 was only 11 days old, so I didn't use it yet.
- **Needs Eddie:** the hosted setup (keys into Vercel, two lines in the Supabase SQL editor) and the iPhone check. Steps are in `docs/ARCHITECTURE.md` under "Setting up nudges on the hosted app". Until then the live app shows "Reminders are not set up on the server yet." and nothing breaks.
- Decision made without asking: a **Send a test reminder** button in Settings, so the iPhone check doesn't mean waiting until 9pm. It is easy to remove later.
- Test note: headless Chrome always reports notifications as blocked, so the **Turn on** button is checked by hand, not in CI.

## 18–23 November 2026: ticket 10 (AI providers)
- Merged before this: #15 (ticket 09, nudges). Eddie did the hosted setup.
- Eddie's prompt decisions: the Journal version is a proofread, never a summary. A Settings switch chooses punctuation-only or also adding small missing words. Speech fillers are removed. Tags get hidden descriptions used only for classification.
- Built a test set of 20 made-up Entries, and `npm run ai:eval` to score each model on them. Eddie added the Groq and Anthropic keys himself.
- My mistakes along the way: two bugs in the test script (the first full run crashed while marking, costing about $1 of Anthropic credit), and some over-strict test expectations, which I loosened and recorded in the ADR.
- Result: Haiku for the proofread, Sonnet for Tags, and Groq Whisper Turbo for speech. Written up as docs/decisions/0002-ai-providers.md (proposed). **Needs Eddie:** approve it, or pick differently.

## 30 November 2026: tickets 12, 13 and 15
- Merged before this: #16 (ticket 10) and #17, from another session: ticket 11 changed to an opt-in **Tidy up** button at Eddie's request, plus a new ticket 17, the streak.
- Eddie's calls for what's left: Tag suggestions arrive when he finishes writing, shown dashed with a ✦, and only a tap adds one. The Scores chart is drawn by hand in the app's colours, with no Tags on it for now. Ticket 16 stays parked.
- **12 Tag suggestions**, on branch `12-ai-tag-proposals`:
  - Tags gained a description, and the starter Tags got the tested ones.
  - Sonnet 5.5 suggests Tags, with Anthropic's server-side fallback on.
  - Chosen suggestions are saved as `proposed_confirmed`.
  - The test set now imports the app's own prompts and models, so it can't drift from what ships.
- Test note: browser tests now always use the local AI stand-ins, even on a machine with real keys in `.env.local` (the Playwright web server gets empty keys).
- **13 Voice Entry**, on branch `13-voice-entry` (built on 12):
  - A big Record button sits above the text box. The phone records, and the server turns it into words with Groq's Whisper Turbo, with the fillers taken out. The words join the text box for checking before Save.
  - The audio is never stored.
  - Test browsers get a microphone that plays a tone. On this Mac, headless Chrome's own pretend microphone never answered.
- **15 Scores over time**, on branch `15-scores-over-time` (built on 13):
  - A Scores page charts the three Scores by week, month, year or all time, with a break in a line wherever a Score is missing.
  - It's drawn by hand in SVG. The colours were checked for colour-blind readers in light and dark mode.
  - I took screenshots on an iPhone-sized screen and fixed two things: the week view was squeezed to the Days so far, and the hover readout was too narrow.
- Hosted steps for Eddie after merging: `npm run db:push:hosted` (12), and `GROQ_API_KEY` in Vercel plus a redeploy (13).
- After #19 merged, CI showed that Playwright's WebKit on Linux can't record. It passed on my Mac's WebKit. The recording tests now skip a browser that can't record, and a new test covers that case. The fix is in #21.
- Another app's dev server took port 3000 on this Mac mid-session, so browser tests can now run on another port (`E2E_PORT=3100`). Only the tests that follow an emailed link need 3000.
