# 11: Journal version (AI cleanup in his own voice)

**What to build:** After Eddie saves an Entry, a small model produces the Journal version: grammar fixed, repetition removed, summarised, still in his own voice. He sees it alongside the Raw text on the journal page. Saving never waits on the AI, and failures retry in the background.

**Blocked by:** 05 (Journal history and search), 10 (AI provider choice)

**Status:** ready-for-agent

- [ ] AI pipeline sits behind one interface with a `cleanup(rawText)` operation, using the provider chosen in ticket 10
- [ ] Cleanup prompt states the strict rules: fix grammar, remove repetition, summarise, keep first person, word choices and tone, add nothing not said (story 17)
- [ ] Saving returns immediately; the Entry is marked pending until cleanup completes (story 12)
- [ ] A scheduled job retries pending Entries until they succeed (story 13)
- [ ] Journal page and history list show the Journal version, with the Raw text one tap away (story 18)
- [ ] Editing an Entry regenerates its Journal version
- [ ] Analysis and export keep using the Raw text (story 19)
- [ ] Tests (with the AI faked): saving succeeds when the fake fails; Entry is pending; a retry fills in the Journal version
