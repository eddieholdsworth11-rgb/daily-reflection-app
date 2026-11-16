# 04: Draft autosave and fast open

**What to build:** If Eddie closes the app halfway through writing, or loses signal, his unsaved words and slider positions are still there when he reopens it. The app opens fast enough on his phone that loading never becomes a reason to put the Entry off.

**Blocked by:** 02 (Typed Entry for today)

**Status:** ready-for-agent

- [ ] Draft text and slider positions autosave locally on the device as Eddie types or moves a slider (F5)
- [ ] Reopening the app restores the draft for the current Day
- [ ] A draft for a Day that has ended is not silently applied to a new Day
- [ ] If Save fails for lack of signal, the draft is kept and Eddie is told it has not saved yet
- [ ] The app shell loads from cache after the first visit, so the Entry screen appears quickly on a phone (F6)
- [ ] Draft is cleared once the Entry saves successfully
