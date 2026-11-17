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
