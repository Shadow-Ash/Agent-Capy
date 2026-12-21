begin;

create table if not exists public.agent_capy_events (
  event_id uuid primary key,
  player_id uuid not null,
  attempt_id uuid not null,
  event text not null check (event in (
    'start', 'elevator', 'lab', 'lab_clear',
    'failed1', 'failed2', 'complete', 'abandoned'
  )),
  level smallint not null check (level in (1, 2)),
  device text not null check (device in ('mobile', 'desktop', 'tablet')),
  os text not null check (os in ('Windows', 'iOS', 'Android', 'Mac', 'Linux', 'Other')),
  browser text not null check (browser in ('Edge', 'Chrome', 'Firefox', 'Safari', 'Other')),
  elapsed_seconds numeric(6,2) check (elapsed_seconds between 0 and 150),
  remaining_seconds numeric(6,2) check (remaining_seconds between 0 and 150),
  reason text,
  occurred_at timestamptz,
  received_at timestamptz not null default now(),
  constraint capy_event_level check (
    (level = 1 and event in ('start', 'elevator', 'failed1', 'abandoned'))
    or (level = 2 and event in ('lab', 'lab_clear', 'failed2', 'complete', 'abandoned'))
  ),
  constraint capy_event_reason check (
    (event in ('failed1', 'failed2') and reason is not null and reason in ('caught', 'timeout'))
    or (event = 'abandoned' and reason is not null and reason in ('restart', 'menu'))
    or (event not in ('failed1', 'failed2', 'abandoned') and reason is null)
  )
);

create index if not exists capy_events_player_idx on public.agent_capy_events (player_id, received_at desc);
create index if not exists capy_events_attempt_idx on public.agent_capy_events (attempt_id);
create index if not exists capy_events_received_idx on public.agent_capy_events (received_at desc);

alter table public.agent_capy_events enable row level security;
revoke all on public.agent_capy_events from public, anon, authenticated, service_role;
grant insert, select on public.agent_capy_events to service_role;

create or replace view public.agent_capy_overview
with (security_invoker = true) as
select
  count(distinct player_id) as unique_browsers,
  count(*) filter (where event = 'start') as level_1_starts,
  count(*) filter (where event = 'lab') as level_2_starts,
  count(*) filter (where event = 'elevator') as level_1_clears,
  count(*) filter (where event = 'lab_clear') as level_2_clears,
  count(*) filter (where event in ('failed1', 'failed2')) as defeats,
  count(*) filter (where event = 'abandoned') as abandoned_attempts,
  count(*) filter (where event = 'complete') as prototype_completions,
  count(distinct player_id) filter (where event = 'complete') as unique_completers,
  round(avg(elapsed_seconds) filter (where event = 'elevator'), 1) as avg_level_1_clear_seconds,
  round(avg(elapsed_seconds) filter (where event = 'lab_clear'), 1) as avg_level_2_clear_seconds,
  count(*) as total_events
from public.agent_capy_events;

create or replace view public.agent_capy_players
with (security_invoker = true) as
select
  player_id,
  min(received_at) as first_seen,
  max(received_at) as last_seen,
  count(*) filter (where event in ('start', 'lab')) as attempts,
  count(*) filter (where event in ('failed1', 'failed2')) as defeats,
  count(*) filter (where event = 'elevator') as level_1_clears,
  count(*) filter (where event = 'lab_clear') as level_2_clears,
  count(*) filter (where event = 'complete') as prototype_completions,
  count(*) filter (where event = 'abandoned') as abandoned_attempts
from public.agent_capy_events
group by player_id;

create or replace view public.agent_capy_devices
with (security_invoker = true) as
select device, os, browser,
  count(distinct player_id) as unique_browsers,
  count(*) filter (where event in ('start', 'lab')) as attempts,
  count(*) filter (where event in ('failed1', 'failed2')) as defeats,
  count(*) filter (where event = 'complete') as prototype_completions
from public.agent_capy_events
group by device, os, browser;

revoke all on public.agent_capy_overview, public.agent_capy_players, public.agent_capy_devices
  from public, anon, authenticated, service_role;

commit;
notify pgrst, 'reload schema';
