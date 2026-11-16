# 03: One journal across devices, editable until midnight

**What to build:** Eddie saves an Entry on his phone, opens the app on his laptop, and sees the same Entry ready to edit. He can keep editing until midnight in his device's local time, after which the Entry locks. Travelling across timezones does not break the Day boundary.

**Blocked by:** 02 (Typed Entry for today)

**Status:** done (this PR)

- [x] Client sends its local date and IANA timezone with every call; the timezone is stored on the Entry
- [x] Opening the app on a second device shows the existing Entry for editing, never a blank duplicate (stories 21, 22)
- [x] Today's Entry is editable until local midnight (story 23)
- [x] An ended Day is read-only (story 24)
- [x] Tests: saves just before and just after local midnight land on different Days, across several timezones
- [x] Tests: an ended Day rejects edits
