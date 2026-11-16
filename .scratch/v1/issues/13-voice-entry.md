# 13: Voice Entry

**What to build:** The record button becomes the most prominent control on the Entry screen. Eddie taps it, speaks about his Day, and the transcription lands in the text box for him to check before saving. The audio is deleted in the same request and never stored.

**Blocked by:** 02 (Typed Entry for today), 10 (AI provider choice)

**Status:** ready-for-agent

- [ ] Large record button sits above the text box (F1, story 5)
- [ ] Recording works on the iPhone home-screen app and on the laptop browser
- [ ] `transcribe(audio)` exists on the server interface, using the provider chosen in ticket 10
- [ ] Transcribed text is appended to the text box, editable before Save (story 6)
- [ ] Audio is never written to storage and is discarded once transcription returns (story 7)
- [ ] Typing remains available as the fallback (story 4)
- [ ] Recording in progress is covered by draft autosave, so a closed app does not lose it once transcribed
- [ ] Tests (with speech-to-text faked): audio is not persisted after `transcribe` returns
