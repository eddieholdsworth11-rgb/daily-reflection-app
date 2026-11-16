# 01: Project skeleton and sign-in

**What to build:** Eddie can open the app's address on his phone and laptop, add it to his phone's home screen, open it full screen like a native app, and sign in with an emailed magic link. He stays signed in on each device across nightly opens. Behind it, the Supabase project exists and the app is deployed somewhere reachable.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] App is deployed at a public address over HTTPS
- [ ] App installs to the iPhone home screen and opens full screen, with its own name and icon
- [ ] App opens and works on the laptop browser
- [ ] Magic-link sign-in works through Supabase authentication
- [ ] Session persists: reopening the app the next day does not ask for sign-in (story F4, 36)
- [ ] Signed-out visitors see only the sign-in screen
- [ ] No analytics or tracking tools are included (story 40)
- [ ] A local Supabase instance can be started for development and tests
