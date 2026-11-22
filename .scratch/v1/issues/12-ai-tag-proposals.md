# 12: AI Tag proposals

**What to build:** After Eddie writes or speaks, the Tags the model thinks apply are pre-proposed on the Entry screen. He confirms or rejects each with one tap, and can still switch on any Tag the model missed.

**Blocked by:** 07 (Tags (manual)), 10 (AI provider choice)

**Status:** ready-for-agent

- [ ] Tags gain an optional description (a column added to `tags`, no data lost). It is shown and edited only in Settings, never on Tag chips, and is sent to the model to decide what each Tag means
- [ ] Starter Tags get the descriptions tested in ticket 10 (`scripts/ai-eval/cases.mjs`)
- [ ] A Tag call on Claude Sonnet 5.5 (docs/decisions/0002-ai-providers.md) returns Tag ids; any id not in the current Tag list is ignored (story 8)
- [ ] Re-run `npm run ai:eval` with the Tag-only prompt and confirm it is still 100% on the test set
- [ ] Proposed Tags appear as highlighted chips awaiting one-tap confirmation (story 9)
- [ ] Unproposed Tags remain available to switch on manually (story 10)
- [ ] Each Entry Tag records its source: proposed and confirmed, or added manually
- [ ] If tagging fails or is slow, saving is not blocked; proposals arriving later appear the next time the Entry is opened
- [ ] Tests (with the AI faked): proposals outside the Tag list are ignored; saving succeeds when tagging fails
