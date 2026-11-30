---
title: Daily Reflection App, version 1
status: ready-for-agent
created: 2026-11-16
sources: BRIEF.md, CONTEXT.md
---

# Daily Reflection App, version 1

## Priorities

This is a journal first. In order, version 1 must:
1. **Get the Entry recorded every night** by removing as much friction as possible.
2. **Be a journal worth keeping**: Eddie's own thoughts, in his own voice, stored durably and easy to reread.
3. **Capture data that supports later AI analysis** (Scores and Tags), without adding friction to step 1.

Where these conflict, the higher priority wins. Analysis is a feature built on the journal, not the core of the product.

## Problem Statement

Eddie wants a lasting record of his days and his thoughts, so he can look back on them and later have AI analyse them to understand himself, including what actually makes him content. Journalling habits fail because they take effort and rely on remembering, so the record never builds up. The journal needs to be fast enough to do every night without thinking, on whichever device is at hand, and personal enough to be worth rereading.

## Solution

An installable web app on his phone and laptop that is, first, a journal. Every night at 9pm it nudges him, and one tap opens straight into recording. He speaks or types freely about his Day. A small model turns the Raw text into a Journal version that is cleaner but still in his own voice. Three quick sliders (Happiness, Contentment, Productivity) and one-tap Tag confirmation add structure without slowing him down. Entries sync across devices, with exactly one per Day, and live in an online database he owns. He can reread and search his journal, and export everything as comma-separated values (CSV). AI analysis of the journal, such as what drives contentment, is a later feature that works on this record.

## User Stories

### Low friction (highest priority)
F1. As Eddie, I want the record button to be the most prominent thing on the Entry screen, so that the fastest path is the default.
F2. As Eddie, I want tapping the notification to open the app and be one tap from recording, so that going from nudge to speaking takes seconds.
F3. As Eddie, I want to finish a whole Entry in under a minute, so that I never skip it for lack of time.
F4. As Eddie, I want no sign-in, setup or choices between me and recording on a normal night, so that nothing gives me a reason to put it off.
F5. As Eddie, I want my in-progress Entry kept if I close the app or lose signal, so that I never lose what I said.
F6. As Eddie, I want the app to open fast on a phone, so that waiting never becomes friction.
F7. As Eddie, I want sliders reachable with my thumb on one screen, so that scoring is quick on the phone.

### Recording an Entry
1. As Eddie, I want to open the app straight onto today's Entry screen, so that recording takes no navigation.
2. As Eddie, I want to set Happiness, Contentment and Productivity on 1 to 10 sliders, so that every Day has comparable Scores.
3. As Eddie, I want each slider to show a one-line definition, so that I score Happiness and Contentment consistently and do not blur them.
4. As Eddie, I want to type a few words about my Day, so that I can journal when I cannot speak aloud.
5. As Eddie, I want to tap a record button and speak instead of typing, so that recording is as fast as possible.
6. As Eddie, I want my speech transcribed into the text box before I save, so that I can check and correct it.
7. As Eddie, I want my audio deleted as soon as it is transcribed, so that no recordings of my private thoughts are kept.
8. As Eddie, I want the app to propose Tags from what I wrote, so that I do not have to tag manually.
9. As Eddie, I want to confirm or reject each proposed Tag with one tap, so that the Tags stay accurate. (Built 30 November 2026 as tap to accept: a suggestion that isn't tapped is never saved.)
10. As Eddie, I want to add a Tag the model missed from the fixed list, so that the data is complete.
11. As Eddie, I want a single Save button, so that the whole Entry is done in one action.
12. As Eddie, I want saving to count immediately even if the AI service is slow or down, so that a bad night never breaks my streak.
13. As Eddie, I want the Journal version and Tag proposals to fill in later if the AI failed at save time, so that nothing is lost.
14. As Eddie, I want the Entry to be complete with Scores alone if I have nothing to say, so that low-energy nights still produce data.

### Own voice
15. As Eddie, I want my Raw text stored exactly as captured, so that I always have the original.
16. As Eddie, I want a Journal version with spelling, punctuation and speech fillers fixed, never summarised or reworded, so that rereading is pleasant and it is still exactly what I said. (Changed 18 November 2026: summarising dropped.)
16a. As Eddie, I want a Settings switch between "punctuation and spelling only" and "also add small missing words", so that I control how much the proofread changes.
17. As Eddie, I want the Journal version to keep my word choices, first person and tone, so that it still sounds like me.
18. As Eddie, I want to see both the Raw text and the Journal version for any Entry, so that I can check the cleanup did not change my meaning.
19. As Eddie, I want analysis to use the Raw text, so that the model's rewriting does not bias the results.

### One Entry per Day, across devices
20. As Eddie, I want at most one Entry per Day, so that each Day is a single data point.
21. As Eddie, I want an Entry saved on my phone to appear on my laptop, so that I can use either device.
22. As Eddie, I want opening the app on the second device to show the existing Entry for editing, so that I never create a duplicate.
23. As Eddie, I want to edit today's Entry until midnight, so that I can fix typos or add something.
24. As Eddie, I want past Entries locked once their Day has ended, unless they were backfilled within the window, so that history is not quietly rewritten.
25. As Eddie, I want the Day to end at midnight in my device's local time, so that it matches how I experience the day when I travel.

### Backfill
26. As Eddie, I want to record an Entry for any of the previous three Days that has none, so that a missed night is recoverable.
27. As Eddie, I want backfilled Entries marked late, so that the analysis can exclude or down-weight them.
28. As Eddie, I want Days older than three days to be impossible to backfill, so that memory-based guesses do not pollute the data.

### Nudges
29. As Eddie, I want a notification at 9pm on both devices if I have not logged, so that I never have to remember.
30. As Eddie, I want the notification repeated every 30 minutes until 10:30pm, so that one missed notification does not cost the Day.
31. As Eddie, I want nudges to stop on every device as soon as an Entry exists, so that I am not nagged after logging.
32. As Eddie, I want to change the reminder time in settings, so that I can tune it to my routine.
33. As Eddie, I want to switch off the repeating nudges while keeping the first reminder, so that I can reduce noise without losing the habit.
34. As Eddie, I want tapping the notification to open straight onto today's Entry, so that the path from nudge to done is one tap.

### Access and installation
35. As Eddie, I want to sign in with an emailed magic link, so that there is no password to remember.
36. As Eddie, I want to stay signed in on each device, so that I am not asked to sign in nightly.
37. As Eddie, I want to install the app to my phone's home screen and open it full screen, so that it feels like a native app.
38. As Eddie, I want my data visible only to my account, so that my journal stays private.
39. As Eddie, I want entry text sent only to AI providers that do not train on my data, so that my thoughts are not reused.
40. As Eddie, I want no analytics or tracking tools in the app, so that nothing leaks out about my usage.

### The journal as a record
J1. As Eddie, I want my Entries stored in an online database I own, so that my journal outlives any device.
J2. As Eddie, I want to reread any past Day as a journal page in my own voice, so that the app is a journal and not just a tracker.
J3. As Eddie, I want to export my whole journal, text included, so that I can hand it to an AI or keep a personal backup.

### Reading back and export
41. As Eddie, I want a scrollable list of Days showing the Journal version, Scores and Tags, so that I can reread my journal.
42. As Eddie, I want to search my Entries by text, so that I can find a particular day or theme.
43. As Eddie, I want Days with no Entry shown as gaps, so that I can see my consistency.
44. As Eddie, I want to export all Entries as a CSV file, so that I can run the regression outside the app.
45. As Eddie, I want each Tag to be its own on or off column in the export, so that the file is ready for regression without reshaping.
46. As Eddie, I want the late flag, the date and the local timezone included in the export, so that the analysis can handle backfill and travel.

### Tags
47. As Eddie, I want to start with ten Tags (exercise, reading, deep work, outside comfort zone, social time, good sleep, outdoors, alcohol, screen-heavy day, learning something), so that the important drivers are covered from day one.
48. As Eddie, I want Tags to be on or off per Day, so that tagging is one tap and the data stays clean.
49. As Eddie, I want to add, rename or retire Tags in settings, so that the list evolves with my life.
50. As Eddie, I want retired Tags kept on historical Entries, so that past data is not lost.
51. As Eddie, I want the model to suggest a new Tag only when a theme keeps recurring across Entries, so that the list stays short.

## Implementation Decisions

- **Friction budget**: under one minute from notification tap to saved Entry. The Entry screen leads with the record button and text box, with sliders and Tag chips below. Drafts autosave locally as Eddie types or records. The app must work on a fresh nightly open without asking him to sign in again.
- **Platform**: an installable web app (progressive web app) serving both phone and laptop from one codebase. iPhone push notifications rely on the app being added to the home screen (iOS 16.4 and later). No App Store distribution in version 1.
- **Backend**: Supabase provides the Postgres database, magic-link authentication, row-level security restricting every row to the owner, and scheduled functions.
- **Single server interface** (the one test seam). All behaviour lives behind these operations:
  - `getDay(date)`: returns the Entry for a Day, or an empty Day with whether it is editable or backfillable.
  - `saveEntry(date, scores, rawText, confirmedTags)`: creates or updates the single Entry for that Day. Rejects Days that are neither the current Day nor within the backfill window. Marks Entries for past Days as late. Triggers cleanup and tagging asynchronously.
  - `listDays(range, searchText)`: Days in order, including gaps, with the Journal version, Scores and Tags.
  - `exportCsv()`: one row per Entry.
  - `isNudgeDue(now)`: decides whether a nudge should be sent, from the reminder time, the 10:30pm cutoff, the 30-minute interval, the repeat setting and whether today has an Entry.
  - `transcribe(audio)`: returns text and discards the audio.
  - Settings operations for reminder time, repeating nudges on or off, and Tag list management.
- **Day resolution**: the client sends its local date and IANA timezone with every call. The server treats the Day as that local calendar date. Midnight is the boundary. The timezone is stored on the Entry.
- **Editability rule**: the current Day is editable until local midnight. A Day up to three days back with no Entry can be backfilled once, then follows the same rule as a past Day. Days older than three days are read-only.
- **Schema (logical)**:
  - Entry: owner, date, timezone, happiness, contentment, productivity (integers 1 to 10), raw text, journal version (nullable until processed), is late, processing status, created and updated times. Unique on owner and date.
  - Tag: owner, name, is retired.
  - Entry Tag: entry, tag, source (proposed and confirmed, or added manually).
  - Settings: owner, reminder time (default 21:00), repeating nudges enabled (default true).
  - Push subscription: owner, device subscription details.
- **AI pipeline**: behind one interface with two jobs, run side by side: the Journal version (proofread) and the ids of proposed Tags, chosen from Eddie's Tag list using each Tag's hidden description. The provider must not train on submitted data (see docs/decisions/0002-ai-providers.md). The proofread keeps Eddie's words in order: it fixes spelling, punctuation and capitalisation, removes speech fillers, and adds small missing words only when that Setting is on. It never summarises or rewords.
- **Failure handling**: saving never waits on the AI. If cleanup or tagging fails, the Entry is saved with status pending, and a scheduled job retries. Proposed Tags arriving after save appear for confirmation next time the Entry is opened.
- **Speech-to-text**: a cheap hosted model (around $0.003 per minute or less). Audio goes from the browser to the server, is transcribed, and is deleted in the same request. It is never written to storage.
- **Nudges**: a Supabase scheduled function runs every few minutes, calls `isNudgeDue` per user, and sends web push to all registered devices. Because Eddie may travel, the reminder time is evaluated in the timezone of his most recent Entry or device registration.
- **Export format**: columns for date, timezone, the three Scores, is late, raw text, journal version, then one 0 or 1 column per Tag (including retired Tags).
- **Glossary**: all terms (Entry, Day, Score, Happiness, Contentment, Productivity, Tag, Nudge, Backfill, Raw text, Journal version) follow CONTEXT.md.

## Testing Decisions

- **What makes a good test**: it exercises the server interface as the app would and checks observable results (what is stored, returned, exported or decided). It does not inspect internal functions, database queries or prompt wording. Tests should survive any internal refactor that keeps behaviour the same.
- **One seam**: all tests go through the server interface listed above, against a local Supabase instance. The speech-to-text provider and the AI pipeline are replaced with fakes that return fixed outputs, or fail on demand.
- **What is covered**:
  - One Entry per Day: a second save for the same Day updates rather than duplicates.
  - Day boundary: saves just before and just after local midnight land on different Days, across several timezones.
  - Edit window: the current Day accepts edits, an ended Day does not.
  - Backfill: Days one to three back with no Entry are accepted and marked late; four days back is rejected; a Day that already has an Entry cannot be backfilled again.
  - AI failure: saving succeeds with the AI fake failing, the Entry is pending, and a retry fills in the Journal version and proposed Tags.
  - Nudge decisions: due at the reminder time, every 30 minutes after, not after 10:30pm, not once an Entry exists, only the first when repeats are off, and following a changed reminder time.
  - Export: correct columns, one column per Tag including retired ones, late flag and timezone present.
  - Privacy: one user cannot read or write another user's Entries (row-level security).
  - Transcription: audio is not persisted after `transcribe` returns.
- **Prior art**: none. This is a new codebase, so these tests set the pattern.

## Out of Scope

- A fourth Score for how hard the Day pushed Eddie (the challenge hypothesis). In the backlog.
- Lagged or multi-day analysis for delayed gratification. In the backlog.
- In-app AI analysis of the journal (patterns, what drives contentment, regression). This is the next feature after version 1. For now, analysis runs outside the app on the export, and version 1 only ensures the data supports it.
- Garmin or other health data integration.
- Native iOS or Android apps and App Store distribution.
- Keeping audio recordings.
- Learning Eddie's writing style from samples or past Entries.
- Weekly pattern summaries.
- Multiple users, sharing or commercial features.
- Full-screen blocking or lockout reminders.

## Further Notes

- Hypothesis to keep in view: contentment may require doing hard things, with a delayed payoff. Version 1 captures it only through the outside comfort zone Tag. The backlog items are what will test it properly.
- The analysis will show correlations from one person's observational data. Causation can run either way (good days may lead to taking on hard things). Results should prompt experiments rather than be treated as proof.
- Meaningful patterns are unlikely before roughly 60 days of Entries.
- If the app is later commercialised, the server interface and schema should carry over to a React Native app built with Expo.
