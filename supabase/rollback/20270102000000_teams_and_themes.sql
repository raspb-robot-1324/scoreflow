-- Undoes 20270102000000_teams_and_themes.sql. The themes and every draw are lost,
-- and so are teams that haven't created their project: their members keep their
-- account. Projects stay as they are. An event in the "teams" phase goes back to
-- "draft". Postgres can't remove a value from a type, so 'teams' stays, unused.

begin;

drop trigger if exists bhx_link_draw on public.profiles;
drop function if exists public.bhx_earlier_draw(uuid[], text);
drop table if exists public.draw_people;
drop table if exists public.team_draws;
drop function if exists public.bhx_draw();
drop function if exists public.bhx_link_draw();

update public.events set phase = 'draft' where phase::text = 'teams';
alter table public.events
  drop column if exists themes,
  drop column if exists themes_released;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'projects' and column_name = 'started'
  ) then
    delete from public.projects where not started;
  end if;
end $$;
alter table public.projects
  drop column if exists team_name,
  drop column if exists started;

commit;

notify pgrst, 'reload schema';
