-- "Meilleur potentiel entrepreneurial": a prize chosen by Brébeuf's
-- entrepreneurship team, with their own kind of account and their own code.
--
-- Only adds things, so it can run before or after the app is deployed. The new
-- role and its code appear once both are done. Safe to run twice.
-- Leaves the check-in app's tables (checkin_*) alone.
-- To undo: supabase/rollback/20261227000000_entrepreneurship_prize.sql

-- Outside the transaction: Postgres can't use a new value until it's committed.
alter type public.user_role add value if not exists 'entrepreneur';

begin;

alter table public.events add column if not exists entrepreneur_join_code text;

-- Gives events that already exist a code, without touching their other codes.
-- Made here at random: this file is public. Same letters as src/lib/codes.ts.
do $$
declare
  this_event record;
  random_bytes bytea;
begin
  for this_event in
    select id from public.events where entrepreneur_join_code is null
  loop
    random_bytes := uuid_send(gen_random_uuid());
    update public.events
    set entrepreneur_join_code = 'ENTRE-' || (
      select string_agg(
        substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + get_byte(random_bytes, i) % 31, 1), ''
      )
      from generate_series(0, 5) i
    )
    where id = this_event.id;
  end loop;
end $$;

-- One choice per event, shared by the whole entrepreneurship team.
create table if not exists public.prize_picks (
  event_id text primary key references public.events (id) on delete cascade,
  project_id text not null references public.projects (id) on delete cascade,
  picked_by uuid not null references public.profiles (id) on delete cascade,
  picked_at timestamptz not null default now()
);
create index if not exists prize_picks_project_id_idx on public.prize_picks (project_id);
create index if not exists prize_picks_picked_by_idx on public.prize_picks (picked_by);

-- Same idea as bhx_guard_score: checked at the moment of saving, and a phase
-- change waits for saves already in flight.
create or replace function public.bhx_guard_prize() returns trigger
language plpgsql set search_path = '' as $$
declare
  current_phase public.event_phase;
  is_vetoed boolean;
begin
  select event.phase, project.vetoed into current_phase, is_vetoed
  from public.projects project
  join public.events event on event.id = project.event_id
  where project.id = new.project_id and event.id = new.event_id
  for share;
  if not found then
    raise exception 'PROJECT_NOT_FOUND';
  end if;
  if current_phase not in ('voting', 'judging') then
    raise exception 'PRIZE_CLOSED';
  end if;
  if is_vetoed then
    raise exception 'PROJECT_DISQUALIFIED';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = new.picked_by and role::text = 'entrepreneur' and event_id = new.event_id
  ) then
    raise exception 'ENTREPRENEURS_ONLY';
  end if;
  return new;
end $$;

drop trigger if exists bhx_guard_prize on public.prize_picks;
create trigger bhx_guard_prize before insert or update on public.prize_picks
  for each row execute function public.bhx_guard_prize();

-- Only the server may read or write, like the app's other tables.
alter table public.prize_picks enable row level security;
revoke all on public.prize_picks from public, anon, authenticated;
grant all on public.prize_picks to service_role;
revoke execute on function public.bhx_guard_prize() from public, anon, authenticated;

commit;

-- Tell the API about the new table and column right away.
notify pgrst, 'reload schema';
