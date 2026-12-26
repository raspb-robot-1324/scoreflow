# Database

Project `brebeufhx-judging`, shared with the Check-In app (`checkin_*` tables).

- `migrations/20261205_brebeufhx_core.sql`: applied.
- `migrations/20261226000000_event_hardening.sql`: **run it once, after deploying
  the app.** Supabase dashboard → SQL Editor → paste → Run.
- `rollback/`: undoes the migration of the same name.

`src/lib/store/testing/live-schema.sql` is a copy of the live structure from
before that migration. The database tests run on it.
