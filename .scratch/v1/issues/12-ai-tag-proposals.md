# 12: AI Tag proposals

**What to build:** After Eddie writes or speaks, the Tags the model thinks apply are pre-proposed on the Entry screen. He confirms or rejects each with one tap, and can still switch on any Tag the model missed.

**Blocked by:** 07 (Tags (manual)), 10 (AI provider choice)

**Status:** ready-for-agent

- [ ] AI pipeline gains a `proposeTags(rawText, tagList)` operation returning only names from the current Tag list (story 8)
- [ ] Proposed Tags appear as highlighted chips awaiting one-tap confirmation (story 9)
- [ ] Unproposed Tags remain available to switch on manually (story 10)
- [ ] Each Entry Tag records its source: proposed and confirmed, or added manually
- [ ] If tagging fails or is slow, saving is not blocked; proposals arriving later appear the next time the Entry is opened
- [ ] Tests (with the AI faked): proposals outside the Tag list are ignored; saving succeeds when tagging fails
