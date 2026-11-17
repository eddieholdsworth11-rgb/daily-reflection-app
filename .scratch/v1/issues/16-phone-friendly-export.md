# 16: Phone-friendly export

**What to build:** On his phone, Eddie can export his journal and choose where it goes (save to Files, AirDrop, Mail, Notes and so on) from the phone's share sheet, without the app getting stuck on a full-screen file.

**Blocked by:** 08 (Full export)

**Status:** not started. Raised by Eddie on 17 November 2026, after the CSV download trapped the installed iPhone app on a full-screen file with no way back. Until this ships, the Export page hides the download on touch screens and shows "Feature in progress".

- [ ] The Export page on a phone has a **Share my journal** button that opens the phone's share sheet with the CSV file attached (the Web Share API, which is built into the browser: no outside service)
- [ ] Where the share sheet can't take files, fall back to something that can't trap the app (for example, showing the CSV as text with a Copy button)
- [ ] The "Feature in progress" notice goes
- [ ] Laptops keep the plain **Download CSV file** link
- [ ] Tests: the share path is offered on phones, the download on laptops, and the shared file matches the download

**Check with Eddie first:**
- Whether anything beyond the share sheet is wanted, such as emailing the export to himself. That would need an email-sending service, which is a third-party service under the project rules.
