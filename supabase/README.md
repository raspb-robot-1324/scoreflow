# Database

Project `brebeufhx-judging`, shared with the Check-In app (`checkin_*` tables).

- `migrations/20261205_brebeufhx_core.sql`: applied.
- `migrations/20261226000000_event_hardening.sql`: **run it once, after deploying
  the app.** Supabase dashboard → SQL Editor → paste → Run.
- `migrations/20261227000000_entrepreneurship_prize.sql`: adds the entrepreneurship
  team's role, code and prize. Run it once, before or after deploying: the new code
  appears in the Codes tab when both are done. It keeps every existing code.
- `rollback/`: undoes the migration of the same name.

`src/lib/store/testing/live-schema.sql` is a copy of the live structure from
before the 20261226 migration. The database tests run on it.
