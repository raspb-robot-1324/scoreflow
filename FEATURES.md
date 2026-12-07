# BrébeufHx 10.0 Judging — Feature List

Adapted from Hack Club [Podium](https://github.com/hackclub/podium) for BrébeufHx.

## Roles (tracks are separate)

- **Organizer (admin)** — create events, share codes, phases, rubric, assignments, booths, veto, AI flags, CSV export
- **Participant (presenter)** — join with presenter code, submit/join team write-up, **cannot peer-vote**, **cannot view leaderboard**
- **Voter** — join with voter code from an **unrelated track**, cast top-3 peer votes (1 pt each), **does not present**
- **Judge** — join with judge invite code, score assigned presenting teams with progress tracking
- **Unassigned** — account created but not yet in a track

## Sign-in & join

- Create account / email sign-in (Supabase Auth when configured; passwordless local fallback)
- `/join` with organizer-issued track code (`HACK` / `VOTE` / `JUDGE` style)
- Demo persona switcher still available for testing
- Team join codes for presenters to attach to an existing project

## Event management

- Organizers create events from the admin console
- Auto-generated codes: presenter, voter, judge (regeneratable)
- Phases: `draft → submission → voting → judging → closed`
  - **draft** — organizers + judges only
  - **submission** — presenters create/edit write-ups
  - **voting / judging** — presenters locked; votes only in **voting**; judging scores in voting+judging
  - **closed** — organizers only
- Multi-event support with active event switch
- Organizer setup checklist
- Organizers assign booth numbers to projects (teams cannot self-assign)
- Presenters see a sticky top booth banner during the voting phase

## On-platform submissions

- Title, tagline, about, inspiration, how we built it, challenges, accomplishments, what’s next
- Tags, built-with, members, GitHub, optional website/video/image
- Multi-image gallery uploads (Supabase Storage); booth shown when organizer-assigned
- Presenters only

## Ship checks

- GitHub, write-up completeness, website deploy, CI/lint
- Manual re-run on project pages

## Voting & judging

- **Only voters** cast peer ballots (top 3, 1 point)
- Presenters blocked from peer voting in API + UI
- Judges score with weighted rubric on assigned projects
- Judge progress bar + “next unscored” shortcut
- Leaderboard combines peer points + judge average (organizers/judges; presenters + voters blocked)
- CSV export for organizers

## Public gallery & QR

- `/gallery` is public/read-only with booth sorting
- Per-project QR codes for mobile floor judging
- Project pages viewable without sign-in

## Bilingual (FR/EN)

- Locale toggle in header / hero
- Shared message catalog for primary surfaces

## Supabase

- Dual-mode: Supabase when env is set, local JSON otherwise
- Tables: profiles, events, projects, peer_ballots, judge_assignments, judge_scores
- Storage bucket: `project-images`

## Branding & DX

- BrébeufHx ice-blue theme, logo, snowfall hero
- Vitest + ESLint, seeded demo data, port 4310
