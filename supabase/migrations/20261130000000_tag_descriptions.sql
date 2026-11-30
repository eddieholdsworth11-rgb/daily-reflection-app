-- Tag suggestions (ticket 12): each Tag can describe what counts as it. Only Settings shows
-- the description; the suggestion model reads it to decide whether a Tag applies to an Entry.
alter table public.tags
  add column description text not null default ''
  check (char_length(description) <= 200);

-- The ten starter Tags, with the descriptions tested in ticket 10 (scripts/ai-eval/cases.mjs).
create function private.starter_tags() returns table (name text, description text, "position" bigint)
language sql
immutable
set search_path = ''
as $$
  select * from unnest(
    array[
      'exercise', 'reading', 'deep work', 'outside comfort zone', 'social time',
      'good sleep', 'outdoors', 'alcohol', 'screen-heavy day', 'learning something'
    ],
    array[
      'Deliberate exercise: gym, run, ride, swim, surf, sport, a long brisk walk. Not ordinary walking around or chores.',
      'Reading a book or long article. Audiobooks count. Not social media, news headlines or work emails.',
      'Two hours or more of focused, uninterrupted work on one demanding task.',
      'Did something that felt scary, new or uncomfortable on purpose, including facing something they had been putting off.',
      'Meaningful time with friends or family, in person or a real conversation by phone or video. Not work meetings or texting.',
      'Slept well last night: enough hours and woke rested.',
      'Spent real time outside in nature or fresh air: park, beach, ocean, bush, garden. Not just walking between places.',
      'The writer drank any alcohol today.',
      'Spent most free time on screens: scrolling, streaming, gaming.',
      'Deliberately studied or practised a new skill or subject, beyond normal work.'
    ]
  ) with ordinality as starter(name, description, "position");
$$;

revoke all on function private.starter_tags() from public, anon, authenticated;

create or replace function public.seed_starter_tags(account uuid) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.tags (owner_id, name, description, position)
  select account, starter.name, starter.description, starter.position
  from private.starter_tags() as starter
  on conflict do nothing;
$$;

-- Existing accounts: a starter Tag that still has its starter name gets its description.
-- Tags that were renamed, or already described, are left as they are.
update public.tags
set description = starter.description
from private.starter_tags() as starter
where public.tags.description = '' and lower(public.tags.name) = starter.name;
