# 14: History calendar

**What to build:** History becomes a calendar Eddie can flick through by week, month or year. Every Day with an Entry is highlighted, so gaps and streaks show at a glance. Search stays, and swaps the calendar for a list of matching Days.

**Blocked by:** 05 (Journal history and search), 06 (Backfill), 07 (Tags (manual))

**Status:** done (this PR)

Decided with Eddie on 17 November 2026: Month view by default, weeks start on Monday, one highlight colour for every Day with an Entry, and Week view shows Day cards.

- [x] Week, Month and Year views, switched by buttons, with arrows to step back and forward
- [x] Days with an Entry are highlighted; tapping one opens its journal page
- [x] Days before the first Entry, and Days still to come, are greyed out
- [x] Missed Days are marked; those that can still be backfilled are marked differently and open the late-Entry form
- [x] Week view shows each Day's date, words, Scores and Tags
- [x] Year view shows twelve small months; tapping a month name opens it in Month view
- [x] Searching hides the calendar and lists only the matching Days; clearing the search brings it back
- [x] Tests: periods, Monday-first weeks, leap years and month steps; each Day's state; the first Entry date; the three views, arrows, backfill and search in the browser
