# 05: Journal history and search

**What to build:** Eddie can scroll back through his Days, see missed Days as gaps, open any Day to reread it as a journal page, and search his Entries by text. Until the AI cleanup lands (ticket 11), the page shows the Raw text.

**Blocked by:** 02 (Typed Entry for today)

**Status:** ready-for-agent

- [ ] `listDays(range, searchText)` exists on the server interface
- [ ] Scrollable list of Days, newest first, showing text preview, Scores and Tags (story 41)
- [ ] Days with no Entry appear as gaps (story 43)
- [ ] Tapping a Day opens a journal page for rereading (J2)
- [ ] Text search filters Days by matching words in the Entry (story 42)
- [ ] The page has a place for the Journal version beside the Raw text, ready for ticket 11 (story 18)
- [ ] Tests: gaps are returned for missing Days; search returns only matching Days
