# BrébeufHx 10.0 Judging

Hackathon judging platform for **BrébeufHx 10.0**, adapted from [Hack Club Podium](https://github.com/hackclub/podium).

**Presenters** submit Devpost-style write-ups on this site.  
**Voters** are a **separate unrelated track** and cast top-3 peer votes (1 point each).  
**Judges** score with an organizer rubric. Presenters do **not** peer-vote.

## Quick start

```bash
cp .env.example .env.local   # optional Supabase keys
npm install
npm run dev   # http://localhost:4310
npm run test
npm run lint
```

## Supabase

When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set, the app uses:

- **Supabase Auth** for email/password signup
- **Postgres** for events, profiles, projects, votes, scores
- **Storage** bucket `project-images` for gallery uploads

Without those env vars, it falls back to a local JSON store in `/data`.

Demo accounts (password `brebeufhx-demo`):

| Role | Email |
|---|---|
| Admin | organizer@brebeufhackathon.com |
| Judge | camille@brebeufhackathon.com |
| Voter | riley.voter@example.com |
| Presenter | maya@example.com |

## How people get in

1. **Organizer** signs in as admin → creates event → shares three codes.
2. Everyone creates an account on `/login` (or uses demo personas).
3. On `/join`, enter the code for your track:
   - Presenter code (demo: `BHX-HACK`) — submit projects
   - Voter code (demo: `BHX-VOTE`) — peer vote only
   - Judge code (demo: `BHX-JUDGE`) — rubric scoring
4. Presenters create/join a team write-up. Voters open **Peer vote** when the phase allows.
5. Public **Gallery** (`/gallery`) shows booth numbers + QR codes for mobile judging.

## Bilingual UI

Toggle **EN / FR** in the header. Copy covers nav, home, gallery, and judge progress labels.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server on **4310** (webpack; avoids a Turbopack `performance.measure` overlay bug) |
| `npm run dev:turbo` | Same with Turbopack |
| `npm run lint` | ESLint |
| `npm run test` | Vitest |
| `npm run build` / `npm start` | Production |

Optional: `GITHUB_TOKEN` for higher GitHub API limits on ship checks.

See [FEATURES.md](./FEATURES.md) for the full list.
