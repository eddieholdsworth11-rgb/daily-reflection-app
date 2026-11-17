-- Tags: Eddie's own list of things a Day can include. Retired, never deleted,
-- so past Entries keep them.
create table public.tags (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  is_retired boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create unique index tags_owner_name_unique on public.tags (owner_id, lower(name));

alter table public.tags enable row level security;

create policy "Owners read their own Tags" on public.tags
  for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "Owners add their own Tags" on public.tags
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "Owners edit their own Tags" on public.tags
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

revoke all on table public.tags from anon, authenticated;
grant select, insert, update on table public.tags to authenticated;

-- Which Tags an Entry has. Both sides must belong to the same owner.
create table public.entry_tags (
  entry_id uuid not null references public.entries (id) on delete cascade,
  tag_id uuid not null references public.tags (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  source text not null check (source in ('manual', 'proposed_confirmed')),
  created_at timestamptz not null default now(),
  primary key (entry_id, tag_id)
);

create index entry_tags_tag_id on public.entry_tags (tag_id);

alter table public.entry_tags enable row level security;

create policy "Owners read their own Entry Tags" on public.entry_tags
  for select to authenticated
  using (owner_id = (select auth.uid()));

-- The subqueries run under the same row-level security, so they only see the owner's rows.
create policy "Owners tag their own Entries with their own Tags" on public.entry_tags
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.entries e where e.id = entry_id)
    and exists (select 1 from public.tags t where t.id = tag_id)
  );

create policy "Owners untag their own Entries" on public.entry_tags
  for delete to authenticated
  using (owner_id = (select auth.uid()));

revoke all on table public.entry_tags from anon, authenticated;
grant select, insert, delete on table public.entry_tags to authenticated;

-- The ten starter Tags, for every new account and every existing one.
create function public.seed_starter_tags(account uuid) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.tags (owner_id, name, position)
  select account, starter.name, starter.position
  from unnest(array[
    'exercise', 'reading', 'deep work', 'outside comfort zone', 'social time',
    'good sleep', 'outdoors', 'alcohol', 'screen-heavy day', 'learning something'
  ]) with ordinality as starter(name, position)
  on conflict do nothing;
$$;

revoke all on function public.seed_starter_tags(uuid) from public, anon, authenticated;

create function public.seed_starter_tags_for_new_account() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.seed_starter_tags(new.id);
  return new;
end;
$$;

revoke all on function public.seed_starter_tags_for_new_account() from public, anon, authenticated;

create trigger seed_starter_tags_on_sign_up
after insert on auth.users
for each row execute function public.seed_starter_tags_for_new_account();

select public.seed_starter_tags(id) from auth.users;
