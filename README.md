# BrébeufHx 10.0 Judging

Hackathon judging platform for **BrébeufHx 10.0**, adapted from [Hack Club Podium](https://github.com/hackclub/podium).

Participants submit a full Devpost-style write-up **directly on this site** (title, story, tags, tech, members, GitHub, optional video). Devpost is optional — teams can import an existing Devpost page into Podium. Automated ship checks verify the write-up, GitHub, optional live websites, and CI/lint signals. Peers cast top-3 votes (1 point each), and designated judges score with an organizer-managed rubric.

## Stack

- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
- File-backed JSON store (`data/store.json`) with seeded demo data
- Demo role switcher (no email/magic-link required locally)

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:4310](http://localhost:4310).

### Useful scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server on port **4310** |
| `npm run lint` | ESLint via Next.js |
| `npm run test` | Vitest unit tests (validators + scoring) |
| `npm run build` | Production build |
| `npm start` | Serve production build on **4310** |

## Demo accounts

On `/login`, pick a seeded role:

- **Organizer Alex** — admin console (phase, rubric, assignments, veto, AI flags)
- **Judge Camille / Sam** — rubric scoring for assigned teams
- **Participants** — gallery browsing + top-3 peer voting

Use **Reset demo data** on the login page to restore the seed.

Optional: set `GITHUB_TOKEN` for higher GitHub API rate limits when re-running live checks.

## Inspiration / license notes

Core product ideas (event phases, project submission, peer voting, repo validation) come from Hack Club’s open-source **Podium**. This app reimplements those flows for BrébeufHx with ice-blue branding, Devpost + deploy checks, dual voting (peers + judges), and organizer tools.

See [FEATURES.md](./FEATURES.md) for the complete feature list.
