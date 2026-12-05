# BrébeufHx 10.0 Judging — Feature List

Adapted from Hack Club [Podium](https://github.com/hackclub/podium) for BrébeufHx.

## Roles (tracks are separate)

- **Organizer (admin)** — create events, share codes, phases, rubric, assignments, veto, AI flags, CSV export
- **Participant (presenter)** — join with presenter code, submit/join team write-up, **cannot peer-vote**
- **Voter** — join with voter code from an **unrelated track**, cast top-3 peer votes (1 pt each), **does not present**
- **Judge** — join with judge invite code, score assigned presenting teams
- **Unassigned** — account created but not yet in a track

## Sign-in & join

- Create account / passwordless email sign-in
- `/join` with organizer-issued track code (`HACK` / `VOTE` / `JUDGE` style)
- Demo persona switcher still available for testing
- Team join codes for presenters to attach to an existing project

## Event management

- Organizers create events from the admin console
- Auto-generated codes: presenter, voter, judge (regeneratable)
- Phases: `draft → submission → voting → judging → closed`
- Multi-event support with active event switch
- Organizer setup checklist

## On-platform submissions (Devpost replacement)

- Title, tagline, about, inspiration, how we built it, challenges, accomplishments, what’s next
- Tags, built-with, members, GitHub, optional website/video/image
- Optional Devpost mirror + **Devpost → Podium** importer
- Presenters only

## Ship checks

- GitHub, write-up completeness, website deploy, CI/lint, optional Devpost
- Manual re-run on project pages

## Voting & judging

- **Only voters** cast peer ballots (top 3, 1 point)
- Presenters blocked from peer voting in API + UI
- Judges score with weighted rubric on assigned projects
- Leaderboard combines peer points + judge average
- CSV export for organizers

## Organizer tools

- Rubric editor, judge assignment, veto, AI flags
- Track code cards + regenerate
- Export leaderboard CSV

## Branding & DX

- BrébeufHx ice-blue theme, logo, snowfall hero
- Vitest + ESLint, seeded demo data, port 4310
