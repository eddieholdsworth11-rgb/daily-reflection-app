# 08: Full export

**What to build:** Eddie can download his whole journal as a comma-separated values (CSV) file, text included, ready to hand to an AI for analysis or keep as a backup.

**Blocked by:** 06 (Backfill), 07 (Tags (manual))

**Status:** ready-for-agent

- [ ] `exportCsv()` exists on the server interface
- [ ] One row per Entry, with columns for date, timezone, the three Scores, late flag, Raw text and Journal version (stories 44, 46, J3)
- [ ] One 0 or 1 column per Tag, including retired Tags (story 45)
- [ ] Text with commas, quotes and line breaks is escaped correctly
- [ ] A download button is reachable from settings
- [ ] Tests: correct columns, retired Tags present, late flag and timezone present
