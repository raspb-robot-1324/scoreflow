# BrébeufHx 10.0 Judging — Feature List

Adapted from Hack Club [Podium](https://github.com/hackclub/podium) and extended for BrébeufHx organizers, judges, and participants.

## Branding & experience

- BrébeufHx 10.0 ice-blue palette (`#0ea5e9` → `#0369a1`) matching [brebeufhackathon.com](https://brebeufhackathon.com/)
- Snowflake mark / logo treatment and social banner hero atmosphere
- Syne + DM Sans typography (not default system/Inter stacks)
- Hero landing with motion (snowfall + rise-in) and clear CTAs
- Responsive layouts for desktop and mobile

## Authentication & roles (demo)

- Local demo sign-in / role switcher (organizer, judge, participant)
- Session cookie for the active persona
- One-click reset of seeded demo data

## Event lifecycle

- Phases: `draft` → `submission` → `voting` → `judging` → `closed`
- Organizer can change phase from the admin console
- Phase-aware messaging in dashboards

## Project gallery & details

- Seeded BrébeufHx-flavored projects with bilingual social-good themes
- Project cards with tagline, team names, and ship-check badges
- Detail page with GitHub / Devpost / website links
- Team roster + join code display
- Veto and AI-flag callouts when present

## On-platform submissions (Devpost replacement)

- Full write-up hosted on BrébeufHx Judging / Podium:
  title, tagline, about, inspiration, how we built it, challenges, accomplishments, what's next
- Tags + “built with” technologies
- Team members (accounts + listed names)
- GitHub (required), website / video / cover image (optional)
- Optional Devpost URL as a **mirror only** — not required
- **Devpost → Podium importer**: paste a Devpost software URL to auto-fill fields, then edit on-site
- Submit + edit flows at `/submit` and `/projects/[id]/edit`

## Ship checks (facilitates judging)

- **GitHub** — URL shape + live public-repo existence (Podium-inspired)
- **Write-up** — on-platform submission completeness (replaces required Devpost)
- **Website deploy** — optional live URL check; rejects localhost; verifies HTTP reachability
- **CI / lint** — GitHub Actions workflow count, commit status, common lint/config files
- **Devpost** — optional; skipped unless a mirror URL is provided
- Per-check statuses: `pending` / `pass` / `warn` / `fail` / `skipped`
- Manual **Re-run ship checks** on project pages

## Participant (peer) voting

- Exactly top **3** selections (configurable via `peerVoteLimit`)
- Each peer vote worth **1 point** (`peerVotePoints`)
- No self-votes / collaborator votes
- Ballot replace/update supported while voting is open
- Visual selection state + open project details without losing context

## Judge scoring

- Designated judges only see assigned projects (admins can preview all)
- Weighted rubric criteria with sliders and notes
- Scores normalized to 0–100 for ranking
- Blocks scoring of vetoed projects
- Shows ship-check badges and AI flags in the judging workspace

## Organizer (admin) tools

- Create / edit / reset the score rubric (name, description, max, weight)
- Assign / unassign judges to projects
- Apply / clear **veto** with reason
- Flag / clear **excessive AI usage** with note
- Promote users between roles
- Combined admin table of checks, peer points, judge averages, totals

## Leaderboard & ranking

- Peer points, judge average, judges completed/assigned, combined total
- Vetoed projects sorted to the bottom / disqualified
- Public leaderboard page (works signed-in or browsing)

## Quality / DX

- Vitest coverage for URL validators and scoring rules
- `npm run lint` via Next.js ESLint
- Seeded dataset for offline demos without Postgres/email/Doppler
- Uncommon local port **4310** to avoid conflicts

## Useful extras included

- Demo-friendly empty/loading/error states on key flows
- Soft vs hard validation (warn vs fail) so flaky networks don’t hard-block demos
- Optional `GITHUB_TOKEN` for higher API limits
- Attribution to Hack Club Podium in UI and docs
