-- Applied to project brebeufhx-judging via Supabase MCP.
-- Kept in-repo for reference / re-apply.

create extension if not exists "pgcrypto";

create type public.user_role as enum (
  'unassigned', 'participant', 'voter', 'judge', 'admin'
);

create type public.event_phase as enum (
  'draft', 'submission', 'voting', 'judging', 'closed'
);

create type public.check_status as enum (
  'pending', 'pass', 'warn', 'fail', 'skipped'
);

-- See MCP migration history for full DDL + RLS + seed.
-- Tables: profiles, events, projects, peer_ballots, judge_assignments, judge_scores
-- Storage bucket: project-images
