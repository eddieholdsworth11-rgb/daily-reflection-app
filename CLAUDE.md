# Daily Reflection App

A personal end-of-day journal for one user (Eddie). Installable web app on phone and laptop, Supabase backend.

## Read first
- `CONTEXT.md`: the domain glossary. Use its terms (Entry, Day, Score, Tag, Nudge, Backfill, Raw text, Journal version) in code, tests, commits and pull requests.
- `docs/SPEC.md`: version 1 spec. Its Priorities section overrides everything: (1) the Entry gets recorded every night with minimal friction, (2) it is a journal worth keeping, (3) the data supports later analysis.
- `docs/BRIEF.md`: background and decisions.
- `.scratch/v1/issues/`: the tickets, numbered in dependency order. Only start a ticket whose blockers are done.

## How to work
- One ticket per branch and per pull request. Reference the ticket number in the title.
- All behaviour is tested through the single server interface described in the spec, against a local Supabase instance, with AI and speech-to-text services faked. Test observable behaviour, not internals.
- A ticket is done only when every acceptance criterion is checked and tests pass.
- Never auto-merge. Eddie reviews and merges every pull request.
- Stop and ask Eddie before: choosing an AI provider, adding any third-party service, changing the schema in a way that loses data, or making a visual design decision not already set.

## Privacy rules (non-negotiable)
- Row-level security on every table; each row belongs to its owner only.
- No analytics, tracking or telemetry libraries.
- Never log Entry text. Never persist audio.
- Secrets live in environment variables and GitHub or Vercel secrets, never in the repository.

## Commands
To be filled in by ticket 01 (install, dev server, local Supabase, tests).
