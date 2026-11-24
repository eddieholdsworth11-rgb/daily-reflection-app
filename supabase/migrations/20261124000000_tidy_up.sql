-- Tidy up (ticket 11): the Journal version is made only when Eddie taps Tidy up.

-- How much the proofread may change, per account (story 16a).
create table public.journal_settings (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  proofread_mode text not null default 'punctuation' check (proofread_mode in ('punctuation', 'small-words')),
  updated_at timestamptz not null default now()
);

alter table public.journal_settings enable row level security;

create policy "Owners read their own journal settings" on public.journal_settings
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owners add their own journal settings" on public.journal_settings
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owners change their own journal settings" on public.journal_settings
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

grant select, insert, update on table public.journal_settings to authenticated;

-- updated_at is the version of what Eddie wrote, which devices compare before saving.
-- An update that only writes the Journal version keeps it, or an open Entry screen would
-- think another device had saved. Every other update moves it on, as before. Changing the
-- Raw text clears the Journal version, because it no longer matches the words.
create function public.entries_before_update() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  content_changed boolean := (new.raw_text, new.timezone, new.happiness, new.contentment, new.productivity, new.entry_date, new.is_late)
    is distinct from (old.raw_text, old.timezone, old.happiness, old.contentment, old.productivity, old.entry_date, old.is_late);
begin
  if new.raw_text is distinct from old.raw_text then
    new.journal_version := null;
    new.processing_status := 'pending';
  end if;
  if content_changed or new.journal_version is not distinct from old.journal_version then
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger entries_set_updated_at on public.entries;

create trigger entries_before_update
before update on public.entries
for each row execute function public.entries_before_update();
