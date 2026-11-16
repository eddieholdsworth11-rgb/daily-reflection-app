-- One Entry per Day per owner. Scores are optional: an unset Score is null.
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id),
  entry_date date not null,
  timezone text not null,
  happiness smallint check (happiness between 1 and 10),
  contentment smallint check (contentment between 1 and 10),
  productivity smallint check (productivity between 1 and 10),
  raw_text text not null default '',
  journal_version text,
  is_late boolean not null default false,
  processing_status text not null default 'pending'
    check (processing_status in ('pending', 'processed', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, entry_date)
);

create function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger entries_set_updated_at
before update on public.entries
for each row execute function public.set_updated_at();

alter table public.entries enable row level security;

create policy "Owners read their own Entries" on public.entries
  for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "Owners add their own Entries" on public.entries
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "Owners edit their own Entries" on public.entries
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Signed-out visitors get nothing; Entries are never deleted through the API.
revoke all on table public.entries from anon, authenticated;
grant select, insert, update on table public.entries to authenticated;
