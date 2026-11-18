-- Nightly nudges: each user's reminder settings, the devices that receive them,
-- and a record of what has been sent so a nudge never goes out twice.

create table public.nudge_settings (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  reminder_time time not null default '21:00',
  repeat_nudges boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.nudge_settings enable row level security;

create policy "Owners read their own nudge settings" on public.nudge_settings
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owners add their own nudge settings" on public.nudge_settings
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owners change their own nudge settings" on public.nudge_settings
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

grant select, insert, update on table public.nudge_settings to authenticated;

-- One row per device that allowed notifications. The keys come from the browser's push service.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  -- The device's timezone when it registered. Nudges follow the most recent of this and the latest Entry.
  timezone text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, endpoint)
);

alter table public.push_subscriptions enable row level security;

create policy "Owners read their own devices" on public.push_subscriptions
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owners add their own devices" on public.push_subscriptions
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owners update their own devices" on public.push_subscriptions
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Owners remove their own devices" on public.push_subscriptions
  for delete to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on table public.push_subscriptions to authenticated;

-- Written only by the scheduled sender, which uses the secret key. Users can read their own.
create table public.nudges_sent (
  owner_id uuid not null references auth.users (id) on delete cascade,
  nudge_date date not null,
  slot time not null,
  sent_at timestamptz not null default now(),
  primary key (owner_id, nudge_date, slot)
);

alter table public.nudges_sent enable row level security;

create policy "Owners read their own sent nudges" on public.nudges_sent
  for select to authenticated using ((select auth.uid()) = owner_id);

grant select on table public.nudges_sent to authenticated;

-- Every five minutes, ask the app to send any nudges that are due.
-- The app's address and the shared secret live in Supabase Vault, entered by hand on the
-- hosted project (see docs/ARCHITECTURE.md). Until both exist, each run does nothing.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create schema if not exists private;

create or replace function private.request_nudges() returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  nudges_url text;
  cron_secret text;
begin
  select decrypted_secret into nudges_url from vault.decrypted_secrets where name = 'nudges_url';
  select decrypted_secret into cron_secret from vault.decrypted_secrets where name = 'cron_secret';
  if nudges_url is null or cron_secret is null then
    return;
  end if;
  perform net.http_post(
    url := nudges_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || cron_secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
end;
$$;

revoke all on function private.request_nudges() from public;

select cron.schedule('request-nudges', '*/5 * * * *', 'select private.request_nudges()');
