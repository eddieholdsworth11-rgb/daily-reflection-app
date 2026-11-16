# 02: Typed Entry for today, saved to the database

**What to build:** Opening the app lands on today's Entry screen. Eddie types a few words in the text box, sets the Happiness, Contentment and Productivity sliders, and taps Save. The Entry is stored in the online database, locked to his account, with at most one Entry per Day. This ticket also establishes the single server seam and its test harness against a local Supabase instance, which every later ticket tests through.

**Blocked by:** 01 (Project skeleton and sign-in)

**Status:** done (this PR)

- [x] App opens directly onto today's Entry screen (story 1)
- [x] Text box sits above the three 1 to 10 sliders; sliders are thumb-reachable on a phone (F7)
- [x] Each slider shows its one-line definition from CONTEXT.md (story 3)
- [x] A single Save button stores the Entry (story 11)
- [x] Scores are optional: an Entry can be saved with text only, Scores only, or both. Unset Scores are stored as empty, not as a default value. (Decision taken under the journal-first priority; revisit if Eddie objects.)
- [x] Raw text is stored exactly as typed (story 15)
- [x] Entry table follows the logical schema in SPEC.md, unique on owner and Day
- [x] Row-level security: one user cannot read or write another user's Entries, verified by a test
- [x] `getDay` and `saveEntry` exist on the server interface; a second save for the same Day updates rather than duplicates, verified by a test
- [x] Test harness runs against local Supabase with the AI and speech-to-text services faked
