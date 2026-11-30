# Acceptance tests

Checks for Eddie to run by hand, as a user, on the live app (https://daily-reflection-app-lime.vercel.app) and the iPhone home-screen app. The automated tests cover the same ground; these confirm it feels right on real devices.

Tick each box when it passes. If one fails, note what happened next to it.

Devices: **Phone** = the installed home-screen app on the iPhone. **Laptop** = a browser on the Mac.

## 01: Sign-in and install
- [ ] Laptop, signed out: opening the address goes straight to the sign-in screen. Typing `/history` or `/settings` after the address also lands there.
- [ ] Laptop: request a sign-in email, tap the link in it, and land on today's Entry.
- [ ] Phone: request a sign-in email from the app, type the 6-digit code, and land on today's Entry.
- [ ] Phone: the app opens full screen (no Safari address bar), named "Reflection", with the moon icon.
- [ ] Phone: close the app fully (swipe it away), reopen it the next day, and you're still signed in.
- [ ] Sign out: you're back on the sign-in screen, and reopening the app keeps you there.
- [ ] A stranger's email (any address that isn't yours) gets "Signups not allowed", not an email.

## 02: Typed Entry
- [ ] Opening the app shows today's date under "Today", with the text box above the three sliders.
- [ ] Each slider shows its one-line definition. On the phone, every slider and Save are easy to reach with your thumb.
- [ ] Sliders start as "Not set". Moving one shows its number; Clear sets it back to "Not set".
- [ ] Save with text only: "Saved." appears. Reopen: the text is there and the sliders are still "Not set".
- [ ] Save with sliders only (no text): it saves.
- [ ] Save with nothing at all: "Write something or set a Score before saving."
- [ ] Type something with line breaks and odd spacing, save, reopen: it's exactly as typed.
- [ ] Supabase dashboard → Table Editor → `entries`: one row for today, with your Scores and text.

## 03: Two devices and midnight
- [ ] Save on the phone, then open the laptop: the same Entry is there, ready to edit.
- [ ] Edit and save on the laptop, then switch back to the phone app: it shows the laptop's edit without you doing anything. (If it doesn't, pull down or reopen, and note it.)
- [ ] Open the app on the laptop and leave it. Save something different on the phone. Then try saving on the laptop: you get "This Entry was changed on another device", and **Load the latest version** shows the phone's text.
- [ ] Leave the app open across midnight (or check just after): the Entry turns read-only with "This Day ended at midnight". **Start today's Entry** gives a blank new Day.
- [ ] The Supabase row's `timezone` column shows your timezone (for example Australia/Sydney), not UTC.

## 04: Drafts, no signal and opening fast
- [ ] Type a few words and move a slider, then close the app without saving. Reopen: they're back, with "Unsaved changes restored."
- [ ] Save, then reopen: no "restored" message, and the saved Entry shows.
- [ ] Phone, after using the app once with signal: switch on Airplane mode and open the app. It still opens on today's Entry.
- [ ] Still in Airplane mode: type something and tap Save. It says "No signal, so this has not saved yet" and the button reads "Waiting for signal…".
- [ ] Switch Airplane mode off: within a few seconds it says "Saved." Check the laptop shows it.
- [ ] Leave an unsaved draft one evening and open the app the next day: today's form is blank, and a note says the draft from yesterday is kept on this device. **Show it** displays it, and **Discard this draft** removes it.
- [ ] The app opens quickly on the phone after the first visit (no long blank screen).

## 05: History and search (now the calendar from ticket 14)
- [ ] Tap a Day: its journal page shows your words exactly as typed, with a **Tidy up** button above them (see 11).
- [ ] Search for a word you wrote: the calendar disappears and only matching Days appear. Search for nonsense: "No Entries match". **Clear search** brings the calendar back.

## 06: Backfill (after PR #9)
- [ ] Skip a night. Next day in History, that Day shows **Add a late Entry**. Add one: it saves, shows **Added late**, and can't be edited.
- [ ] History marks that Day **· Late**. In Supabase its `is_late` is true.
- [ ] A Day four or more back with no Entry just says "No Entry", with no way to add one.
- [ ] Leave an unsaved draft, then open the app the next day. The note about the leftover draft offers **Add it as a late Entry**, which opens it with your words filled in.

## 07: Tags (after PR #10, and after running `npm run db:push:hosted`)
- [ ] The Entry screen shows ten Tag chips below the sliders. Tap to switch one on (filled) or off.
- [ ] Save with a couple of Tags on, then reopen: still on. History and the journal page list them.
- [ ] **Settings** → add a Tag: it appears as a chip. Rename one: the new name shows on the chip and on past Days.
- [ ] Retire a Tag you used on a past Day: the chip disappears, but that past Day still shows it. **Bring back** restores it.
- [ ] Adding a Tag with a name you already have says "You already have a Tag with that name."

## 08: Export (after PR #11)
- [ ] **On the laptop:** Settings → **Download my journal** → **Download CSV file** downloads `daily-reflection-<date>.csv`.
- [ ] Open it in Numbers or Excel: one row per Day, oldest first; your words intact (commas, quotes, line breaks, emoji); empty cells for unset Scores; `is_late` 1 on backfilled Days; a `tag: …` column per Tag with 1 or 0, including retired ones.

## 14: History calendar (after PR #13)
- [ ] **History** opens on this month, weeks starting Monday. Days with an Entry are filled circles; tapping one opens its journal page.
- [ ] Missed Days in the last three have dashed rings; tapping one opens the late-Entry form. Older missed Days (after your first Entry) have plain rings. Days before your first Entry, and Days still to come, are grey.
- [ ] **Week** shows seven Day cards with words, Scores and Tags. **Year** shows twelve small months; tapping a month's name opens it.
- [ ] The **‹ ›** arrows step back and forward. Forward stops at the current week, month or year.
- [ ] Looks right in dark mode.

## 16: Export page (after the export page PR)
- [ ] **On the phone, in the installed app:** Settings → **Download my journal** opens an Export page with "Feature in progress" and no download button. **‹ Back to Settings** takes you back; nothing gets stuck.
- [ ] **On the laptop:** the same page also has **Download CSV file**, which still downloads the file.

## 09: Nightly nudges (after the nudges PR, and after the hosted setup in docs/ARCHITECTURE.md)
- [ ] In Safari (not installed), Settings → Reminders says to add the app to the Home Screen first.
- [ ] In the installed iPhone app: **Turn on reminders on this device** asks to allow notifications. After you allow, it says "Reminders are on for this device".
- [ ] **Send a test reminder** shows "How was your Day?" on the phone within a few seconds. Tapping it opens today's Entry screen.
- [ ] Do the same on the laptop. One test reminder reaches both devices.
- [ ] At 9pm with no Entry, both devices get a reminder; again at 9:30, 10:00 and 10:30.
- [ ] Save an Entry: no more reminders that night, on either device.
- [ ] Change the time to a few minutes from now and save: the reminder comes at the new time. Untick the repeat: only that first one comes.

## 11: Tidy up (after the Tidy up PR, `npm run db:push:hosted`, and ANTHROPIC_API_KEY in Vercel)
- [ ] Save an Entry with a few typos and no full stops. Saving does nothing else: no tidied copy appears on its own.
- [ ] Tap **Tidy up**: within a few seconds a **Journal version** appears under Save, with spelling and punctuation fixed. The text box still shows your words exactly as typed.
- [ ] Every word in the Journal version is yours, in your order: nothing summarised, reworded or "corrected" slang.
- [ ] Change the words and Save: the old Journal version goes, and **Tidy up** is offered again.
- [ ] Change only a slider and Save: the Journal version stays.
- [ ] The journal page for a past Day offers **Tidy up** too, and shows both versions afterwards.
- [ ] **Settings → Tidy up** → **Also add small missing words** → Save. Tidy up an Entry with a missing "to" or "the": it's added. Switch back and it isn't.
- [ ] Without signal, Tidy up says it couldn't tidy up, and the Entry stays saved.

## 17: Streak (after the Tidy up PR)
- [ ] Today shows "N days in a row" (or "Save tonight to start your streak" on a fresh journal). Before saving tonight, it says "Save tonight to make it N+1".
- [ ] Save tonight's Entry: the count goes up straight away. On a 3rd, 7th, 14th, 30th … Day, a short congratulation appears.
- [ ] Skip a night. Next day, Today says you missed it and offers **Add a late Entry** to win the streak back. Add it, return to Today: the streak includes it and the note has gone.
- [ ] After a broken streak, "Best N days" shows next to the current one.

## 12: Tag suggestions (after the Tag suggestions PR and `npm run db:push:hosted`)
- [ ] **Settings → Tags**: each Tag has a "What counts" box under its name, filled in for the ten starter Tags. Change one, tap **Save**, reload: it stays. The Entry screen never shows these.
- [ ] On Today, write about your Day (say a run at the beach), then tap a slider or tap away from the text box. Within a few seconds the Tags that fit show a dashed outline and a ✦, with "Suggested from what you wrote".
- [ ] Tap one suggestion: it fills in like a normal Tag. Save and reload: only the ones you tapped are on.
- [ ] Write about plans ("tomorrow I'll go for a run") and nothing else: no exercise suggestion.
- [ ] Without signal, leave the text box: nothing is suggested, and Tags still work by tapping.

## 13: Voice Entry (after the voice PR, with GROQ_API_KEY in Vercel and a redeploy)
- [ ] On the iPhone home-screen app, Today shows a big **● Record** button above the text box. Without GROQ_API_KEY it isn't there, and typing works as always.
- [ ] Tap **Record**. The first time, the iPhone asks to use the microphone: allow it. The button turns red and counts up: "■ Stop · 0:05".
- [ ] Talk about your Day, with a few "um"s, then tap **Stop**. Within a few seconds your words appear at the end of the text box, without the "um"s. Nothing is saved yet.
- [ ] Close the app before saving and open it again: the words are still there ("Unsaved changes restored").
- [ ] Fix anything misheard, then Save. Tag suggestions appear for what you said.
- [ ] Record on the laptop too (the browser asks for the microphone once).
- [ ] Turn the microphone off for the app in iPhone Settings, then tap Record: it says the microphone is off and to type instead.

## 15: Scores over time (after the Scores PR)
- [ ] The top bar reads Today · History · Scores · Settings. **Scores** opens on this month: three lines (Happiness blue, Contentment orange, Productivity green) with each one's average in the key.
- [ ] A Day with no Entry, or with a Score left unset, is a break in that line, never a dip to the bottom.
- [ ] **Week**, **Month**, **Year** and **All** switch the range. ‹ › step back and forward like History, and › is greyed out on the current period.
- [ ] On the laptop, hovering the chart shows the date and all three Scores for the nearest Day. On the iPhone, tap and drag across it.
- [ ] **Show as a table** lists every Day's Scores, and each Day links to its journal page.
- [ ] Switch the iPhone to dark mode: the chart's colours change with it and stay easy to tell apart.
