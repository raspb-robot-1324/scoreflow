-- Undoes 20261227000000_entrepreneurship_prize.sql. The choice and the code are
-- lost. People who had the role keep their account, without a role.
-- Postgres can't remove a value from a type, so 'entrepreneur' stays, unused.

begin;

drop table if exists public.prize_picks;
drop function if exists public.bhx_guard_prize();
update public.profiles set role = 'unassigned', event_id = null
  where role::text = 'entrepreneur';
alter table public.events drop column if exists entrepreneur_join_code;

commit;

notify pgrst, 'reload schema';
