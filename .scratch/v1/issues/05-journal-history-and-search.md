# 05: Journal history and search

**What to build:** Eddie can scroll back through his Days, see missed Days as gaps, open any Day to reread it as a journal page, and search his Entries by text. Until the AI cleanup lands (ticket 11), the page shows the Raw text.

**Blocked by:** 02 (Typed Entry for today)

**Status:** done (this PR)

- [x] `listDays(range, searchText)` exists on the server interface
- [x] Scrollable list of Days, newest first, showing text preview, Scores and Tags (story 41). Tags are added to the list by ticket 07, which creates them.
- [x] Days with no Entry appear as gaps (story 43)
- [x] Tapping a Day opens a journal page for rereading (J2)
- [x] Text search filters Days by matching words in the Entry (story 42)
- [x] The page has a place for the Journal version beside the Raw text, ready for ticket 11 (story 18)
- [x] Tests: gaps are returned for missing Days; search returns only matching Days
