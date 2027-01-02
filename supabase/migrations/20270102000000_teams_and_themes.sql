-- Teams before projects, themes and the constraint draw.
--
-- 1. A "teams" phase, between "draft" and "submission".
-- 2. A team exists before its project. Both stay in one row of `projects`:
--    `started` says whether the team has created its project yet. Every project
--    that exists today counts as started, so nothing changes for it.
-- 3. Each team chooses one of the themes organizers wrote, or draws a surprise
--    constraint, which it may draw again once. It can change path, and finds the
--    same constraint if it comes back.
--
-- Best run before deploying the app, but either order works: it only adds things,
-- and until it runs the app leaves out the Teams phase and the themes. Safe to run twice.
-- Leaves the check-in app's tables (checkin_*) alone.
-- To undo: supabase/rollback/20270102000000_teams_and_themes.sql

-- Outside the transaction: Postgres can't use a new value until it's committed.
alter type public.event_phase add value if not exists 'teams' before 'submission';

begin;

alter table public.projects
  add column if not exists team_name text not null default '',
  add column if not exists started boolean not null default true;

-- A list of {id, kind: theme | constraint, name and text in both languages}. They
-- stay out of reach of every page until `themes_released`.
alter table public.events
  add column if not exists themes jsonb not null default '[]',
  add column if not exists themes_released boolean not null default false;

-- What a team chose or drew. The row outlives the team: see draw_people.
create table if not exists public.team_draws (
  id uuid primary key default gen_random_uuid(),
  event_id text not null references public.events (id) on delete cascade,
  project_id text unique references public.projects (id) on delete set null,
  -- The theme they chose. Empty on the constraint path.
  choice_id text not null default '',
  -- The constraint they drew, kept while they're on a theme. Empty until they
  -- draw, or if organizers remove it.
  theme_id text not null default '',
  -- The constraint they had before drawing again.
  previous_id text,
  -- How many times they've drawn.
  draws int not null default 1 check (draws in (0, 1, 2)),
  -- Brought along by a teammate who had already drawn with another team.
  carried boolean not null default false,
  drawn_by uuid references public.profiles (id) on delete set null,
  drawn_at timestamptz not null default now()
);
create index if not exists team_draws_event_id_idx on public.team_draws (event_id);
create index if not exists team_draws_drawn_by_idx on public.team_draws (drawn_by);

-- The last draw each person was part of, so that leaving for a new team
-- doesn't give anyone another one.
create table if not exists public.draw_people (
  person_id uuid primary key references public.profiles (id) on delete cascade,
  draw_id uuid not null references public.team_draws (id) on delete cascade
);
create index if not exists draw_people_draw_id_idx on public.draw_people (draw_id);

-- What someone on this team drew with another one, if it's still on the list.
create or replace function public.bhx_earlier_draw(team text, event text)
returns setof public.team_draws
language sql stable set search_path = '' as $$
  select draw.*
  from public.profiles person
  join public.draw_people link on link.person_id = person.id
  join public.team_draws draw on draw.id = link.draw_id
  join public.events on events.id = draw.event_id
  where person.project_id = team and draw.event_id = event
    and events.themes @> jsonb_build_array(
      jsonb_build_object('id', draw.theme_id, 'kind', 'constraint'))
  order by draw.draws desc, draw.drawn_at
  limit 1
$$;

-- Choosing and drawing. The app only says which team is drawing; the result is
-- picked here, one team at a time, among the constraints the fewest teams have.
create or replace function public.bhx_draw() returns trigger
language plpgsql set search_path = '' as $$
declare
  this_event record;
  earlier public.team_draws;
begin
  -- Nothing to decide: the team or the person was deleted, or organizers removed
  -- the constraint.
  if tg_op = 'UPDATE' and (new.draws < old.draws
    or (new.draws = old.draws and new.choice_id = old.choice_id)) then
    return new;
  end if;

  -- One at a time. It also makes a phase change wait for draws in flight.
  select themes_released, phase::text as phase, themes into this_event
  from public.events where id = new.event_id for no key update;
  if not found or not this_event.themes_released
    or this_event.phase not in ('teams', 'submission') then
    raise exception 'DRAW_CLOSED';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = new.drawn_by and role = 'participant'
      and event_id = new.event_id and project_id = new.project_id
  ) then
    raise exception 'NOT_ON_TEAM';
  end if;

  if new.choice_id <> '' and not this_event.themes @> jsonb_build_array(
    jsonb_build_object('id', new.choice_id, 'kind', 'theme')) then
    raise exception 'THEME_GONE';
  end if;
  -- Only a change of path: what they drew stays as it is.
  if new.draws = 0 or (tg_op = 'UPDATE' and new.draws = old.draws) then
    return new;
  end if;

  new.choice_id := '';
  if tg_op = 'INSERT' or old.draws = 0 then
    select * into earlier from public.bhx_earlier_draw(new.project_id, new.event_id);
    if found then
      new.theme_id := earlier.theme_id;
      new.previous_id := earlier.previous_id;
      new.draws := earlier.draws;
      new.carried := true;
      return new;
    end if;
    new.draws := 1;
    new.previous_id := null;
  else
    new.previous_id := old.theme_id;
  end if;

  select choice->>'id' into new.theme_id
  from jsonb_array_elements(this_event.themes) choice
  where choice->>'kind' = 'constraint' and choice->>'id' is distinct from new.previous_id
  order by (
    select count(*) from public.team_draws other
    where other.event_id = new.event_id and other.project_id is not null
      and other.id <> new.id and other.theme_id = choice->>'id'
  ), random()
  limit 1;
  if new.theme_id is null then
    raise exception 'DRAW_CLOSED';
  end if;
  return new;
end $$;

-- Everyone on a team that has drawn is part of its draw, including people who
-- join later. Choosing a theme ties nobody.
create or replace function public.bhx_link_draw() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'profiles' then
    insert into public.draw_people (person_id, draw_id)
    select new.id, id from public.team_draws where project_id = new.project_id and draws > 0
    on conflict (person_id) do update set draw_id = excluded.draw_id;
  elsif new.draws > 0 then
    insert into public.draw_people (person_id, draw_id)
    select id, new.id from public.profiles where project_id = new.project_id
    on conflict (person_id) do update set draw_id = excluded.draw_id;
  else
    delete from public.draw_people where draw_id = new.id;
  end if;
  return null;
end $$;

drop trigger if exists bhx_draw on public.team_draws;
create trigger bhx_draw before insert or update on public.team_draws
  for each row execute function public.bhx_draw();

drop trigger if exists bhx_link_draw on public.team_draws;
create trigger bhx_link_draw after insert or update of draws on public.team_draws
  for each row execute function public.bhx_link_draw();

drop trigger if exists bhx_link_draw on public.profiles;
create trigger bhx_link_draw after update of project_id on public.profiles
  for each row when (new.project_id is not null)
  execute function public.bhx_link_draw();

-- Only the server may read or write, like the app's other tables.
alter table public.team_draws enable row level security;
alter table public.draw_people enable row level security;
revoke all on public.team_draws, public.draw_people from public, anon, authenticated;
grant all on public.team_draws, public.draw_people to service_role;
revoke execute on function public.bhx_draw(), public.bhx_link_draw(),
  public.bhx_earlier_draw(text, text)
  from public, anon, authenticated;
-- bhx_draw() calls it, as the server.
grant execute on function public.bhx_earlier_draw(text, text) to service_role;

commit;

-- Tell the API about the new tables and columns right away.
notify pgrst, 'reload schema';
