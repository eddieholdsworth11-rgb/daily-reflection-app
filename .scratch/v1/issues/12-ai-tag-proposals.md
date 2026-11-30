# 12: AI Tag proposals

**What to build:** After Eddie writes or speaks, the Tags the model thinks apply are pre-proposed on the Entry screen. He confirms or rejects each with one tap, and can still switch on any Tag the model missed.

**Blocked by:** 07 (Tags (manual)), 10 (AI provider choice)

**Changed 30 November 2026 (Eddie):** suggestions arrive when Eddie finishes writing (he leaves the text box, or a recording's words land), before Save. They show as dashed chips with a ✦, and only a tap adds one. Suggestions are not stored, so one that arrives after he has left the screen is simply not shown.

**Status:** done (this PR)

- [x] Tags gain an optional description (a column added to `tags`, no data lost). It is shown and edited only in Settings, never on Tag chips, and is sent to the model to decide what each Tag means
- [x] Starter Tags get the descriptions tested in ticket 10 (`scripts/ai-eval/cases.mjs`)
- [x] A Tag call on Claude Sonnet 5.5 (docs/decisions/0002-ai-providers.md) returns Tag ids; any id not in the current Tag list is ignored (story 8)
- [x] Re-run `npm run ai:eval` with the Tag-only prompt and confirm it is still 100% on the test set
- [x] Proposed Tags appear as highlighted chips awaiting one-tap confirmation (story 9)
- [x] Unproposed Tags remain available to switch on manually (story 10)
- [x] Each Entry Tag records its source: proposed and confirmed, or added manually
- [x] If tagging fails or is slow, saving is not blocked; ~~proposals arriving later appear the next time the Entry is opened~~ suggestions are asked for before Save and never stored (see the change above)
- [x] Tests (with the AI faked): proposals outside the Tag list are ignored; saving succeeds when tagging fails
