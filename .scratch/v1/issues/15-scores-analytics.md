# 15: Scores over time (analytics page)

**What to build:** A page that charts Happiness, Contentment and Productivity over a chosen range, so Eddie can see how his Days have been trending. It is styled like the rest of the app.

**Blocked by:** 07 (Tags (manual)), 14 (History calendar)

**Status:** done (this PR). Eddie chose on 30 November 2026: charts drawn by hand in the app, and no Tags on the chart for now.

- [x] A new screen (likely its own place in the top bar) with a line chart of the three Scores
- [x] Range buttons: week, month, year and all time, matching the History calendar's buttons
- [x] Days with no Entry, or a Score left unset, show as breaks in the line, not as zero
- [x] Charts use the app's colours, in light and dark mode
- [x] Tests: the right Scores for each range, unset Scores left out, another user's Scores never included

**Decide with Eddie first:**
- What draws the charts: a small charting library that runs entirely inside the app, or charts drawn by hand. Either way nothing is sent to an outside service. Story 40 rules out analytics and tracking tools, which report on how he uses the app; a page that charts his own Scores is a different thing and is fine.
- Whether Tags appear on the chart (for example, marking Days tagged "exercise"). That starts to overlap with in-app AI analysis, which the spec lists as the next feature after version 1.
