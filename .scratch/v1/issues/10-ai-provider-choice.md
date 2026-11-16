# 10: AI provider choice

**What to build:** A short, evidenced decision on which providers to use for the three low-level AI tasks: cleanup into the Journal version, Tag proposals, and speech-to-text. Eddie wants cheap Chinese or open-source models, but the journal is private, so data handling decides first and price second. The outcome is recorded as an architecture decision record (ADR) in the project.

**Blocked by:** 02 (Typed Entry for today)

**Status:** ready-for-agent

- [ ] Shortlist covers Chinese hosted application programming interfaces (APIs), open-source models on third-party hosts, and self-hosting
- [ ] Each option compared on: training on submitted data, data retention period, where data is processed and under which jurisdiction, cost per nightly Entry, and quality on a few sample Entries
- [ ] Each claim about retention or training is backed by the provider's current published terms, with links
- [ ] A clear recommendation for each of the three tasks, which may use different providers
- [ ] ADR written under the project's docs folder, following the domain-modeling ADR format
- [ ] Eddie approves the choice before tickets 11, 12 and 13 start
