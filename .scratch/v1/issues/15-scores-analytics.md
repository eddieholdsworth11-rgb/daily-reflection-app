# 15: Scores over time (analytics page)

**What to build:** A page that charts Happiness, Contentment and Productivity over a chosen range, so Eddie can see how his Days have been trending. It is styled like the rest of the app.

**Blocked by:** 07 (Tags (manual)), 14 (History calendar)

**Status:** not started. Raised by Eddie on 17 November 2026 as a future feature.

- [ ] A new screen (likely its own place in the top bar) with a line chart of the three Scores
- [ ] Range buttons: week, month, year and all time, matching the History calendar's buttons
- [ ] Days with no Entry, or a Score left unset, show as breaks in the line, not as zero
- [ ] Charts use the app's colours, in light and dark mode
- [ ] Tests: the right Scores for each range, unset Scores left out, another user's Scores never included

**Decide with Eddie first:**
- What draws the charts: a small charting library that runs entirely inside the app, or charts drawn by hand. Either way nothing is sent to an outside service. Story 40 rules out analytics and tracking tools, which report on how he uses the app; a page that charts his own Scores is a different thing and is fine.
- Whether Tags appear on the chart (for example, marking Days tagged "exercise"). That starts to overlap with in-app AI analysis, which the spec lists as the next feature after version 1.
