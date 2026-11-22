# 11: Journal version (AI cleanup in his own voice)

**What to build:** After Eddie saves an Entry, a small model produces the Journal version: a proofread of his own words (spelling, punctuation, capitalisation, speech fillers removed, small missing words only if the Setting allows). Never summarised or reworded. Tags are proposed by a separate call at the same time (ticket 12). He sees it alongside the Raw text on the journal page. Saving never waits on the AI, and failures retry in the background.

**Blocked by:** 05 (Journal history and search), 10 (AI provider choice)

**Status:** ready-for-agent

- [ ] AI pipeline sits behind one interface, using the provider and the prompt chosen in ticket 10 (`scripts/ai-eval/prompt.mjs`): the proofread runs on Claude Haiku 5.5 (docs/decisions/0002-ai-providers.md); the Tag call (ticket 12) runs beside it
- [ ] Settings switch: "Punctuation and spelling only" or "Also add small missing words" (story 16a), saved per account and passed to the prompt
- [ ] Entries with no Raw text (Scores only) skip the AI call
- [ ] Saving returns immediately; the Entry is marked pending until cleanup completes (story 12)
- [ ] A scheduled job retries pending Entries until they succeed (story 13)
- [ ] Journal page and history list show the Journal version, with the Raw text one tap away (story 18)
- [ ] Editing an Entry regenerates its Journal version
- [ ] Analysis and export keep using the Raw text (story 19)
- [ ] Tests (with the AI faked): saving succeeds when the fake fails; Entry is pending; a retry fills in the Journal version
