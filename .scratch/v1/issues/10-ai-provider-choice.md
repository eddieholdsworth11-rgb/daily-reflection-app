# 10: AI provider choice

**What to build:** A short, evidenced decision on which providers to use for the three low-level AI tasks: cleanup into the Journal version, Tag proposals, and speech-to-text. Eddie wants cheap Chinese or open-source models, but the journal is private, so data handling decides first and price second. The outcome is recorded as an architecture decision record (ADR) in the project.

**Blocked by:** 02 (Typed Entry for today)

**Status:** done (PR #16). Eddie approved docs/decisions/0002-ai-providers.md on 23 November 2026.

- [x] Shortlist covers Chinese hosted application programming interfaces (APIs), open-source models on third-party hosts, and self-hosting
- [x] Each option compared on: training on submitted data, data retention period, where data is processed and under which jurisdiction, cost per nightly Entry, and quality on a few sample Entries
- [x] Each claim about retention or training is backed by the provider's current published terms, with links
- [x] A clear recommendation for each of the three tasks, which may use different providers
- [x] ADR written under the project's docs folder, following the domain-modeling ADR format
- [x] Eddie approves the choice before tickets 11, 12 and 13 start
