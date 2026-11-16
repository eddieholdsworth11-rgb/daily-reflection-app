# 0001: Layered server behind one journal interface

**Date:** 2026-11-17 · **Status:** accepted

## Decision
All journal behaviour lives behind `createJournal` (`src/server/journal/journal.ts`). Rules (`entry.ts`, `day.ts`) are plain functions with no database or clock. Anything outside the app (database, clock, AI, speech-to-text, later push) is reached through an interface in `ports.ts`, and `src/server/composition.ts` plugs in the real versions.

## Why
- The spec asks for one test seam. Screens and tests calling the same interface means tests check what the app really does.
- Eddie wants the code to follow SOLID, and local versus hosted Supabase to be a settings switch, not a code change.
- AI and speech-to-text must be faked in tests (cost, speed, failing on demand), so they need to be plug-in parts from the start.

## Consequences
- The Supabase repository is not faked. It runs against the real local Supabase, because row-level security can only be proven by a real database.
- Every new outside service gets a port and a fake in `tests/support/fakes.ts`. When a real one is added, a shared contract test checks the fake and the real one behave alike.
