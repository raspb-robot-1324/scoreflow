-- Locks this app's tables to the server and makes the event rules hold even when
-- many people save at the same instant.
--
-- ORDER: deploy the app first, then run this. The previous version of the app
-- rewrites whole tables on every save and would trip over the rules below. The
-- new version works both before and after.
--
-- Safe to run twice. Touches only: events, profiles, projects, peer_ballots,
-- judge_assignments, judge_scores and the project-images bucket. The check-in
-- app's tables (checkin_*) are left alone.
-- To undo: supabase/rollback/20261226000000_event_hardening.sql

begin;

-- 1. Team membership now lives only in profiles.project_id. Carry over links
--    that exist only in the old projects.member_ids list. First run only:
--    otherwise a second run would put people back on teams they left.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'events'
      and column_name = 'phase_ends_at'
  ) then
    update public.profiles person
    set project_id = project.id
    from public.projects project
    where person.project_id is null
      and person.role = 'participant'
      and person.event_id = project.event_id
      and person.id::text = any (project.member_ids);
  end if;
end $$;

-- 2. End time of the current phase, for the countdown.
alter table public.events add column if not exists phase_ends_at timestamptz;

-- 3. Two projects can't share a booth, whatever the capitals ("a1" and "A1").
--    Team codes already have such a rule (projects_event_join_code_idx).
create unique index if not exists projects_event_booth_key
  on public.projects (event_id, lower(booth_number))
  where booth_number is not null;

create index if not exists profiles_event_id_idx on public.profiles (event_id);
create index if not exists profiles_project_id_idx on public.profiles (project_id);
create index if not exists peer_ballots_event_id_idx on public.peer_ballots (event_id);
create index if not exists judge_assignments_project_id_idx
  on public.judge_assignments (project_id);
create index if not exists judge_scores_project_id_idx
  on public.judge_scores (project_id);

-- 4. Rules checked at the moment of saving. Each message is an error code the
--    app translates. "for share" makes a phase change wait for saves already in
--    flight, so nothing lands after voting or judging has closed.
create or replace function public.bhx_guard_ballot() returns trigger
language plpgsql set search_path = '' as $$
declare
  current_phase public.event_phase;
begin
  select phase into current_phase
  from public.events where id = new.event_id for share;
  if current_phase is distinct from 'voting' then
    raise exception 'VOTING_CLOSED';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = new.voter_id and role = 'voter' and event_id = new.event_id
  ) then
    raise exception 'VOTERS_ONLY';
  end if;
  return new;
end $$;

create or replace function public.bhx_guard_score() returns trigger
language plpgsql set search_path = '' as $$
declare
  current_phase public.event_phase;
  is_vetoed boolean;
begin
  select event.phase, project.vetoed into current_phase, is_vetoed
  from public.projects project
  join public.events event on event.id = project.event_id
  where project.id = new.project_id
  for share;
  if current_phase is null or current_phase not in ('voting', 'judging') then
    raise exception 'JUDGING_CLOSED';
  end if;
  if is_vetoed then
    raise exception 'PROJECT_DISQUALIFIED';
  end if;
  return new;
end $$;

create or replace function public.bhx_guard_team() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.project_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.project_id is not distinct from old.project_id then
    return new;
  end if;
  -- One at a time per team, so two people can't both take the last seat.
  perform 1 from public.projects where id = new.project_id for update;
  if (
    select count(*) from public.profiles
    where project_id = new.project_id and id <> new.id
  ) >= 4 then
    raise exception 'TEAM_FULL';
  end if;
  return new;
end $$;

drop trigger if exists bhx_guard_ballot on public.peer_ballots;
create trigger bhx_guard_ballot before insert or update on public.peer_ballots
  for each row execute function public.bhx_guard_ballot();

drop trigger if exists bhx_guard_score on public.judge_scores;
create trigger bhx_guard_score before insert or update on public.judge_scores
  for each row execute function public.bhx_guard_score();

drop trigger if exists bhx_guard_team on public.profiles;
create trigger bhx_guard_team before insert or update of project_id on public.profiles
  for each row execute function public.bhx_guard_team();

-- 5. Only the server may read or write. The public key ships to every browser,
--    and until now it could read every email and access code.
do $$
declare
  this_table text;
  this_policy record;
begin
  foreach this_table in array array[
    'events', 'profiles', 'projects',
    'peer_ballots', 'judge_assignments', 'judge_scores'
  ] loop
    for this_policy in
      select policyname from pg_policies
      where schemaname = 'public' and tablename = this_table
    loop
      execute format('drop policy %I on public.%I', this_policy.policyname, this_table);
    end loop;
    execute format('alter table public.%I enable row level security', this_table);
    execute format('revoke all on public.%I from public, anon, authenticated', this_table);
    execute format('grant all on public.%I to service_role', this_table);
  end loop;
end $$;

revoke execute on function
  public.bhx_guard_ballot(), public.bhx_guard_score(), public.bhx_guard_team()
  from public, anon, authenticated;

-- 6. Photos stay publicly viewable, but only the server may add or remove them.
do $$
declare
  this_policy record;
begin
  for this_policy in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and cmd <> 'SELECT'
      and concat(qual, with_check) like '%project-images%'
  loop
    execute format('drop policy %I on storage.objects', this_policy.policyname);
  end loop;
exception
  when insufficient_privilege or undefined_table then
    raise notice 'Remove the write policies of the project-images bucket by hand: Storage > Policies.';
end $$;

commit;

-- Tell the API about the new column right away.
notify pgrst, 'reload schema';
