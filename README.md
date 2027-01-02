# BrébeufHx 10.0: projects, voting and judging

Teams form and pick their theme here, then write their project page. The public votes for its favourites, and
judges score at the tables. Everything is in English and French.

Next.js 16, Supabase (accounts, database, photos), Vercel.

## Run it on your computer

```bash
npm install
npm run dev:local
```

Opens on <http://localhost:4311> with nine made-up projects and a list of demo
people on `/login`. It saves to `data/store.json` and can't reach the live
database. There is one email and password per role in
[src/lib/seed.ts](./src/lib/seed.ts) (`TEST_LOGINS`). Demo codes: `BHX-HACK` (presenter), `BHX-VOTE` (public), `BHX-JUDGE`,
`BHX-ENTRE` (entrepreneurship team), `BHX-ORG`.

`npm run dev` uses `.env.local`. **If the live Supabase keys are in there, you
are editing the live event.**

| Command | What it does |
|---|---|
| `npm run dev:local` | The app on test data |
| `npm test` | Rules, database and translations |
| `npm run build && npm run rehearsal` | Plays a whole event with 291 people against the production build, on throwaway data |
| `npm run lint`, `npm run typecheck` | Code checks |

## Settings

See [.env.example](./.env.example). In production, `NEXT_PUBLIC_SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY` are required: without them the app stops with an
error rather than saving votes somewhere they'd be lost. Set `ORGANIZER_EMAIL` to the
main admin's email: without it, nobody can manage organizers in the app.

## Put a new version online

1. Run any new file from `supabase/migrations/` (see
   [supabase/README.md](./supabase/README.md)).
2. Then deploy the app. Until the migration has run, the app works without the
   Teams phase and the themes.

## Running the event

Everything is in the control panel (`/admin`).

1. **Codes**: share one per group. Presenters, public, judges, the
   entrepreneurship team and organizers each have their own, and the code decides what someone can do.
2. **Teams**: type the themes and the mystery constraints, in French and English.
   Teams can't see them yet. You can add, change and remove them at any time, even
   during the event: if you remove something teams have, they pick again.
3. **Now**: open the Teams phase. Everyone makes a team or joins one, solo included.
4. **Teams**: press "Release the themes" when you announce them. The choice opens on
   every team's page within about ten seconds. Each team takes a theme, or draws a
   mystery constraint. "Let them pick again" is there for exceptions.
5. **Now**: open submissions when hacking starts, so teams can create their project.
   Late teams can still form, choose and draw. The timer is only shown to
   people; nothing closes until an organizer moves to the next phase.
6. **Projects**: number the tables, then print the signs.
7. **Judges**: share out the projects.
8. **Now**: open voting. This locks the project pages. Judges can score from
   here until the event closes.
9. The entrepreneurship team chooses its winner on its own page, from the opening
   of voting until the event closes. The choice shows up in the results.
10. **Now**: move to judging to end the vote, and close the event when judges
    are done. Results are only ever visible to judges and organizers.

Someone used the wrong code, or forgot their password? **People** fixes both. It is
also where organizers create accounts for judges, and where the main admin
(`ORGANIZER_EMAIL`) creates them for the other organizers, so those codes can stay
private.

## Where things are

| Folder | Contents |
|---|---|
| `src/app` | Pages, and the API in `src/app/api` |
| `src/lib/services` | The event's rules: who can do what, and when |
| `src/lib/store` | The database, and the local file used for tests |
| `src/lib/i18n` | All text, in `en.ts` and `fr.ts` |
| `supabase` | Database changes and how to undo them |

[FEATURES.md](./FEATURES.md) lists what the app does. It started from
[Hack Club Podium](https://github.com/hackclub/podium).
