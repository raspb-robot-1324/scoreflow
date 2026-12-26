-- Undoes 20261226000000_event_hardening.sql, except two things on purpose:
--   * the tables stay closed to the public key (that was a data leak). The app
--     uses the server key and doesn't need it reopened;
--   * people linked to their team by the backfill stay linked.

begin;

drop trigger if exists bhx_guard_ballot on public.peer_ballots;
drop trigger if exists bhx_guard_score on public.judge_scores;
drop trigger if exists bhx_guard_team on public.profiles;
drop function if exists public.bhx_guard_ballot();
drop function if exists public.bhx_guard_score();
drop function if exists public.bhx_guard_team();

drop index if exists public.projects_event_booth_key;
drop index if exists public.profiles_event_id_idx;
drop index if exists public.profiles_project_id_idx;
drop index if exists public.peer_ballots_event_id_idx;
drop index if exists public.judge_assignments_project_id_idx;
drop index if exists public.judge_scores_project_id_idx;

commit;

-- phase_ends_at is kept: dropping it would lose the countdown, and the app
-- works with or without it.
