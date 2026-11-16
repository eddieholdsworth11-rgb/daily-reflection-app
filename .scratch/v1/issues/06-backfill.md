# 06: Backfill

**What to build:** If Eddie misses a night, he can record an Entry for any of the previous three Days that has none. Backfilled Entries are flagged late. Anything further back cannot be backfilled.

**Blocked by:** 03 (One journal across devices, editable until midnight)

**Status:** ready-for-agent

- [ ] Missed Days within three Days back offer a way to add an Entry from the history list (story 26)
- [ ] Backfilled Entries are stored with the late flag set (story 27)
- [ ] Days more than three back cannot be backfilled (story 28)
- [ ] A Day that already has an Entry cannot be backfilled again
- [ ] Tests: Days one to three back with no Entry are accepted and marked late; four back is rejected; a Day with an Entry is rejected
