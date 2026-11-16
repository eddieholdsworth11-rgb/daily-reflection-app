# Daily Reflection App: Project Brief

Captured from the opening conversation, Monday 16 November 2026. Personal project first; commercialisation is a possible later step.

## Goal
Primary: a personal journal and database of Eddie's days and thoughts, recorded every night. Getting the entry done must be as frictionless as possible, so the habit sticks.

Secondary: AI analysis of the recorded journal after the fact, including what drives contentment. This is a feature built on the journal, not the core of the product.

Priority order for every design decision: (1) the entry gets recorded every night, (2) the journal is pleasant to keep and reread, (3) the data supports later analysis.

## Core requirements (stated by Eddie)
- Daily end-of-day prompt via notification, so there is no need to remember or decide to do it.
- Input by typed text, or optionally by speaking (speech-to-text), if a cheap model supports it.
- Works on both phone and laptop, with sync between them.
- One entry per day: completing it on either device marks the day done everywhere, so the other device is not nagged.
- Sleek, well-designed, app-like feel.
- Three tracked metrics: happiness, contentment, productivity.
- Entries are tagged (examples: exercise, reading, productive work, doing something out of the comfort zone) so tags can feed a later regression.

## Decisions so far
- Starting as a personal tool. Native app via the App Store is not needed now.
- Leading option: installable web app (added to home screen, with push notifications) plus Supabase for storage, login and the scheduled reminder. A later move to React Native with Expo remains possible if commercialised.
- Garmin integration: deferred to a later phase.
- Voice input: optional speech-to-text, only if a cheap model supports it. Audio is deleted straight after transcription and only the text is kept.
- Metrics: happiness, contentment (the original "contempt"), productivity, each scored 1 to 10. Happiness is how the day felt, contentment is how settled he feels about where life is heading, productivity is output against intention.
- Forcing: notification at 9pm, repeating every 30 minutes until logged or 10:30pm, silent on the other device once logged. No lockout. Eddie can turn the nudges off in settings (exact scope to be confirmed).
- Day boundary: ends at midnight. Missed days can be backfilled for up to 3 days and are flagged late.
- Tags: short fixed list seeded by Eddie. AI proposes tags from the typed entry and he confirms with one tap. New tags only when something keeps recurring.
- AI provider: Eddie is considering a cheap Chinese or open-source model for the low-level tasks (cleanup, tagging, possibly transcription). It must be secure, with no training on his data and acceptable data retention. Provider choice happens after the project skeleton and database are built.
- Privacy: entry text may go to an AI provider that does not train on his data. Database locked to his account only, no analytics tools in the app.
- Platform: installable web app (added to the home screen) with Supabase for storage, login and the scheduled reminder. A move to React Native with Expo stays possible if commercialised.
- Entry screen: one screen, under a minute. Three sliders, one text box, AI-proposed tags as chips to confirm, one Save button.
- Starter tags (ten): exercise, reading, deep work, outside comfort zone, social time, good sleep, outdoors, alcohol, screen-heavy day, learning something. Editable later.
- Editing: an entry can be edited until its day ends. Data exportable as comma-separated values (CSV).
- Sign-in: emailed magic link.
- Tags are on or off per day, with no intensity.
- Regression runs outside the app at first, on the exported CSV, analysed together with Claude.
- Dual purpose: the app is both a journal and an optimisation tool.
- Own voice: Eddie speaks or types freely. A small model then fixes grammar, removes repetition and summarises, while keeping his own voice. Both the raw text and the cleaned version are stored. Analysis uses the raw text.
- Voice capture: in-app record button using a cheap cloud speech-to-text model (roughly 0.3 cents per minute or cheaper, with at least one provider offering a free quota). Typing stays available.
- Voice preservation: strict rules in the cleanup prompt only (fix grammar, remove repetition, summarise, keep his word choices, first person and tone). No writing samples or style learning for now.
- Timezone: the device's local time decides when a day ends.
- History: a simple scrollable day list showing the journal version, scores and tags, with text search.
- Two devices: the app always shows the day's single entry. If one is already saved on the other device, it opens for editing until the day ends.
- Reminder time: 9pm by default, adjustable in settings.
- AI failure: the raw text is saved immediately and counts as the day's entry. Cleanup and tag suggestions retry in the background and fill in later.

## Backlog (not in the first build)
- Fourth score: how hard the day pushed him (1 to 10), to test the challenge hypothesis below. Deliberately not added yet.
- Lagged analysis (effects spread over several days) to test delayed gratification. To be revisited once data exists.

## Hypothesis to test (from Eddie)
Contentment requires doing something hard. If everything comes easily, he is not pushed past his comfort zone and misses the delayed gratification that matters. The analysis should be able to test whether challenge predicts contentment, and whether the effect shows up later rather than the same day.
- Analysis: ranked list of tags by effect on contentment, tested same day and next day, reviewed at around 60 days, with a weekly pattern summary before then.

## Suggestions from Claude (not yet confirmed by Eddie)
- Ratings entered by hand on 1 to 10 sliders; AI extracts tags from the spoken or typed text.
- Short, mostly fixed tag list; AI may suggest new tags only when something recurs.
- Include lagged effects in the regression (for example, exercise yesterday against mood today).
- Expect meaningful patterns only after roughly two to three months of data.
- Weekly summary of noticed patterns to sustain the habit.

## Open questions for the grilling session
- What exactly counts as "contentment" versus "happiness" for scoring purposes?
- How hard should the "forcing" mechanism be (notification only, repeated nudges, lock-screen style)?
- Voice capture: transcription approach, and whether the audio is kept or discarded.
- Privacy and data ownership for a journal this personal.
- What the regression output should look like and what decision it should support.
