# 17: Streak

**What to build:** A streak on the Today screen: how many Days in a row have an Entry, the best run so far, a word of congratulation at milestones, and a way to win back a streak broken by a missed night inside the backfill window. Asked for by Eddie on 24 November 2026 ("gamify this in a way and create a streak"). It serves Priority 1: a reason to record every night.

**Blocked by:** 06 (Backfill)

**Status:** done (this PR)

- [x] The Today screen shows "N days in a row", and "Save tonight to make it N+1" while today is still open. A streak that ends yesterday stays alive until midnight
- [x] The best run is shown when it is longer than the current one
- [x] Saving today counts the streak up straight away, without reloading
- [x] Milestones (3, 7, 14, 21, 30, 50, 100 … 365 days) get a short congratulation right after saving
- [x] Late Entries count, so a missed night can be won back: when a missed Day in the backfill window would join the streak back up, the Today screen says so and links to its late-Entry form (story 12: "a bad night never breaks my streak")
- [x] Days "in a row" follow the device's calendar Day, like everything else
- [x] Tests: the streak rules (`tests/streak.test.ts`), the streak through the server interface, and the browser flow

**Ideas for later (check with Eddie):**
- Put the streak in the 9pm reminder ("Keep your 12-day streak going"). It is not Entry text, so it fits the privacy rules.
- A small badge row in History for milestones reached.
