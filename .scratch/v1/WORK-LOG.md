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
