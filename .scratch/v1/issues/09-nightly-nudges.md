# 09: Nightly nudges

**What to build:** At 9pm, if Eddie has not logged, both his phone and laptop get a notification. It repeats every 30 minutes until 10:30pm and stops on every device as soon as an Entry exists. Tapping the notification opens today's Entry. He can change the reminder time and switch off the repeats, but the first reminder always fires.

**Blocked by:** 02 (Typed Entry for today)

**Status:** ready-for-agent

- [ ] Each device registers a web push subscription after Eddie grants permission
- [ ] Settings for reminder time (default 9pm) and repeating nudges on or off (default on) (stories 32, 33)
- [ ] `isNudgeDue(now)` exists on the server interface
- [ ] A scheduled function runs every few minutes and sends push to all registered devices when a nudge is due
- [ ] Reminder time is evaluated in the timezone of the most recent Entry or device registration
- [ ] Tapping a notification opens today's Entry screen, one tap from recording (F2, story 34)
- [ ] Tests: due at the reminder time; due every 30 minutes after; not after 10:30pm; not once an Entry exists; only the first when repeats are off; follows a changed reminder time
- [ ] Manually verified on an iPhone with the app installed to the home screen
