# 11: Journal version (Tidy up, in his own voice)

**What to build:** A **Tidy up** button under a saved Entry. Tapping it makes the Journal version: a proofread of Eddie's own words (spelling, punctuation, capitalisation, speech fillers removed, small missing words only if the Setting allows). Never summarised or reworded. He sees it beside the Raw text, which never changes. Tags are proposed by a separate call later (ticket 12).

**Changed 24 November 2026 (Eddie):** Tidy up is opt-in. It runs only when Eddie taps it, never automatically on save. So there is no pending state to retry in the background: if the AI fails, the Entry is already saved and he can tap again.

**Blocked by:** 05 (Journal history and search), 10 (AI provider choice)

**Status:** done (this PR)

- [x] AI pipeline sits behind one interface (`AiPipeline` in `src/server/journal/ports.ts`), with the proofread from ticket 10's prompt running on Claude Haiku 5.5 (`src/server/ai/`)
- [x] Settings switch: "Punctuation and spelling only" or "Also add small missing words" (story 16a), saved per account and passed to the prompt
- [x] Entries with no Raw text (Scores only) offer no Tidy up and refuse it on the server
- [x] Saving never waits on the AI (story 12): the AI only runs when Tidy up is tapped
- [x] ~~A scheduled job retries pending Entries~~ Not needed now Tidy up is opt-in: a failure says so, and the button stays for another try
- [x] Journal page shows the Journal version, with the Raw text below it (story 18)
- [x] Editing an Entry's words clears its Journal version, and Tidy up is offered again
- [x] Analysis and export keep using the Raw text (story 19); the export also has the Journal version column
- [x] Tests (with the AI faked): saving never calls the AI; a failing AI leaves the Entry saved and untouched; a reply that summarised is refused; Tidy up fills in the Journal version
