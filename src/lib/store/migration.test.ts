import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "fs";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase, MIGRATIONS } from "./testing/supabase-in-memory";

const read = (file: string) => ({
  migration: readFileSync(file, "utf8"),
  rollback: readFileSync(file.replace("migrations", "rollback"), "utf8"),
});
const [{ migration, rollback }, prize, teams] = MIGRATIONS.map(read);

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const DATA = `
  insert into events (id, name, slug, participant_join_code, voter_join_code, judge_invite_code, rubric, phase)
    values ('e', 'E', 'e', 'H', 'V', 'J', '[]', 'submission');
  insert into auth.users (id, email)
    select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, n || '@x.co'
    from generate_series(1, 9) n;
  update profiles set event_id = 'e', role =
      (case when n <= 6 then 'participant' when n = 7 then 'voter' when n = 8 then 'judge' else 'admin' end)::user_role
    from (select right(id::text, 12)::int n, id from auth.users) person
    where person.id = profiles.id;
  insert into projects (id, event_id, name, join_code, member_ids, booth_number)
    values ('p1', 'e', 'One', 'T1', array['${uuid(1)}', '${uuid(9)}'], 'A1'), ('p2', 'e', 'Two', 'T2', '{}', null);
`;

describe("hardening migration", () => {
  let db: PGlite;
  const teamOf = async (n: number) =>
    (
      await db.query<{ project_id: string | null }>(
        "select project_id from profiles where id = $1",
        [uuid(n)],
      )
    ).rows[0].project_id;
  const setPhase = (phase: string) =>
    db.exec(`update events set phase = '${phase}'`);

  beforeAll(async () => {
    db = await createDatabase({ migrations: 0 });
    await db.exec(DATA);
    await db.exec(migration);
  });

  it("links presenters from the old member list, and only presenters", async () => {
    expect(await teamOf(1)).toBe("p1");
    expect(await teamOf(9)).toBeNull();
  });

  it("can run twice without putting people back on a team they left", async () => {
    await db.exec(
      `update profiles set project_id = null where id = '${uuid(1)}'`,
    );
    await db.exec(migration);
    expect(await teamOf(1)).toBeNull();
  });

  it("shuts out the public key and signed-in browsers", async () => {
    for (const role of ["anon", "authenticated"]) {
      for (const table of [
        "events",
        "profiles",
        "projects",
        "peer_ballots",
        "judge_assignments",
        "judge_scores",
      ]) {
        await db.exec(`set role ${role}`);
        await expect(db.query(`select * from ${table}`)).rejects.toThrow(
          /permission denied/,
        );
        await expect(db.query(`delete from ${table}`)).rejects.toThrow(
          /permission denied/,
        );
        // Nobody can make themselves an organizer around the app.
        if (table === "profiles") {
          await expect(db.query("update profiles set role = 'admin'")).rejects.toThrow(
            /permission denied/,
          );
        }
        await db.exec("reset role");
      }
    }
    await db.exec("set role service_role");
    expect((await db.query("select * from events")).rows).toHaveLength(1);
    await db.exec("reset role");
  });

  it("removes write access to photos but nobody else's policies", async () => {
    const { rows } = await db.query<{ policyname: string }>(
      "select policyname from pg_policies where schemaname = 'storage' order by 1",
    );
    expect(rows.map((r) => r.policyname)).toEqual([
      "project_images_public_read",
      "somebody else's bucket",
    ]);
  });

  it("caps teams at four", async () => {
    for (const n of [1, 2, 3, 4]) {
      await db.exec(
        `update profiles set project_id = 'p2' where id = '${uuid(n)}'`,
      );
    }
    await expect(
      db.exec(`update profiles set project_id = 'p2' where id = '${uuid(5)}'`),
    ).rejects.toThrow("TEAM_FULL");
  });

  it("refuses ballots outside voting and from anyone but voters", async () => {
    const vote = (n: number) =>
      db.exec(`insert into peer_ballots (voter_id, event_id, project_ids) values ('${uuid(n)}', 'e', '{p1}')
        on conflict (voter_id, event_id) do update set project_ids = excluded.project_ids`);
    await expect(vote(7)).rejects.toThrow("VOTING_CLOSED");
    await setPhase("voting");
    await vote(7);
    await expect(vote(1)).rejects.toThrow("VOTERS_ONLY");
    await setPhase("judging");
    await expect(vote(7)).rejects.toThrow("VOTING_CLOSED");
  });

  it("refuses scores outside judging and for disqualified projects", async () => {
    const score = (project: string) =>
      db.exec(`insert into judge_scores (judge_id, project_id, scores) values ('${uuid(8)}', '${project}', '{}')
        on conflict (judge_id, project_id) do update set scores = excluded.scores`);
    await setPhase("judging");
    await score("p1");
    await db.exec("update projects set vetoed = true where id = 'p2'");
    await expect(score("p2")).rejects.toThrow("PROJECT_DISQUALIFIED");
    await setPhase("closed");
    await expect(score("p1")).rejects.toThrow("JUDGING_CLOSED");
  });

  it("refuses the same booth twice, whatever the capitals", async () => {
    await expect(
      db.exec("update projects set booth_number = 'a1' where id = 'p2'"),
    ).rejects.toThrow(/booth/);
  });

  it("can be rolled back and reapplied", async () => {
    await db.exec(rollback);
    await setPhase("draft");
    await db.exec(`update peer_ballots set project_ids = '{p2}'`);
    await db.exec(migration);
    await expect(
      db.exec(`update peer_ballots set project_ids = '{p1}'`),
    ).rejects.toThrow("VOTING_CLOSED");
  });
});

describe("entrepreneurship prize migration", () => {
  let db: PGlite;
  const codes = async () =>
    (await db.query<{ code: string }>("select entrepreneur_join_code code from events order by id")).rows.map((r) => r.code);
  const setPhase = (phase: string) => db.exec(`update events set phase = '${phase}'`);
  const pick = (project: string, by = 7, event = "e") =>
    db.exec(`insert into prize_picks (event_id, project_id, picked_by) values ('${event}', '${project}', '${uuid(by)}')
      on conflict (event_id) do update set project_id = excluded.project_id, picked_by = excluded.picked_by`);

  beforeAll(async () => {
    db = await createDatabase({ migrations: 1 });
    await db.exec(DATA);
    await db.exec(`insert into events (id, name, slug, participant_join_code, voter_join_code, judge_invite_code)
      values ('f', 'F', 'f', 'H2', 'V2', 'J2');
      insert into projects (id, event_id, name, join_code) values ('q', 'f', 'Q', 'T3')`);
    await db.exec(prize.migration);
    await db.exec(`update profiles set role = 'entrepreneur' where id = '${uuid(7)}'`);
  });

  it("gives each event its own code, once, and leaves the others alone", async () => {
    const before = await codes();
    expect(new Set(before).size).toBe(2);
    for (const code of before) expect(code).toMatch(/^ENTRE-[2-9A-HJKMNP-Z]{6}$/);
    await db.exec(prize.migration);
    expect(await codes()).toEqual(before);
    const { rows } = await db.query("select participant_join_code, voter_join_code, judge_invite_code from events where id = 'e'");
    expect(rows).toEqual([{ participant_join_code: "H", voter_join_code: "V", judge_invite_code: "J" }]);
  });

  it("shuts out the public key and signed-in browsers", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await expect(db.query("select * from prize_picks")).rejects.toThrow(/permission denied/);
      await expect(db.query("delete from prize_picks")).rejects.toThrow(/permission denied/);
      await db.exec("reset role");
    }
  });

  it("checks the phase, the person and the project when saving", async () => {
    await expect(pick("p1")).rejects.toThrow("PRIZE_CLOSED");
    await setPhase("voting");
    await pick("p1");
    await expect(pick("p1", 8)).rejects.toThrow("ENTREPRENEURS_ONLY");
    await expect(pick("q")).rejects.toThrow("PROJECT_NOT_FOUND");
    await expect(pick("q", 7, "f")).rejects.toThrow("ENTREPRENEURS_ONLY");
    await db.exec("update projects set vetoed = true where id = 'p2'");
    await expect(pick("p2")).rejects.toThrow("PROJECT_DISQUALIFIED");
    await setPhase("closed");
    await expect(pick("p1")).rejects.toThrow("PRIZE_CLOSED");
    expect((await db.query("select project_id from prize_picks")).rows).toEqual([{ project_id: "p1" }]);
  });

  it("can be rolled back and reapplied", async () => {
    await db.exec(prize.rollback);
    const { rows } = await db.query(`select role, event_id from profiles where id = '${uuid(7)}'`);
    expect(rows).toEqual([{ role: "unassigned", event_id: null }]);
    await db.exec(prize.migration);
    expect(new Set(await codes()).size).toBe(2);
  });
});

describe("teams and themes migration", () => {
  let db: PGlite;
  const rows = async (sql: string) => (await db.query(sql)).rows;
  const everything = async () =>
    Promise.all(
      ["profiles", "projects", "peer_ballots", "judge_assignments", "judge_scores", "prize_picks", "events"].map(
        (table) => rows(`select to_jsonb(t) - 'started' - 'team_name' - 'themes' - 'themes_released' as row from ${table} t order by 1::text`),
      ),
    );

  beforeAll(async () => {
    db = await createDatabase({ migrations: 2 });
    await db.exec(DATA);
    await db.exec(`
      update profiles set project_id = 'p1' where id in ('${uuid(1)}', '${uuid(2)}');
      update events set phase = 'voting';
      insert into peer_ballots (voter_id, event_id, project_ids) values ('${uuid(7)}', 'e', '{p1,p2}');
      insert into judge_assignments values ('${uuid(8)}', 'p1');
      insert into judge_scores (judge_id, project_id, scores) values ('${uuid(8)}', 'p1', '{"impact": 9}');`);
  });

  it("changes nothing that exists, even when run twice", async () => {
    const before = await everything();
    await db.exec(teams.migration);
    await db.exec(teams.migration);
    expect(await everything()).toEqual(before);
    expect(await rows("select distinct started, team_name from projects")).toEqual([{ started: true, team_name: "" }]);
    expect(await rows("select themes, themes_released from events")).toEqual([{ themes: [], themes_released: false }]);
  });

  it("puts the new phase before submissions", async () => {
    expect(await rows("select unnest(enum_range(null::event_phase))::text phase")).toEqual(
      ["draft", "teams", "submission", "voting", "judging", "closed"].map((phase) => ({ phase })),
    );
  });

  it("still accepts what the version of the app that is online writes", async () => {
    await db.exec(`update events set phase = 'submission';
      insert into projects (id, event_id, name, join_code) values ('old', 'e', 'Old app', 'T9');
      update profiles set project_id = 'old' where id = '${uuid(3)}'`);
    expect(await rows("select started from projects where id = 'old'")).toEqual([{ started: true }]);
  });

  it("shuts out the public key and signed-in browsers", async () => {
    for (const role of ["anon", "authenticated"]) {
      for (const table of ["team_draws", "draw_people", "events"]) {
        await db.exec(`set role ${role}`);
        await expect(db.query(`select * from ${table}`)).rejects.toThrow(/permission denied/);
        await db.exec("reset role");
      }
    }
  });

  it("lets the server choose and draw", async () => {
    await db.exec(`update events set themes_released = true, themes =
      '[{"id":"t","kind":"theme"},{"id":"a","kind":"constraint"},{"id":"b","kind":"constraint"}]'`);
    await db.exec("set role service_role");
    await db.exec(`insert into team_draws (event_id, project_id, drawn_by, choice_id, draws) values ('e', 'old', '${uuid(3)}', 't', 0)`);
    await db.exec("update team_draws set draws = 1 where project_id = 'old'");
    await db.exec("update team_draws set draws = 2 where project_id = 'old'");
    await db.exec("reset role");
    expect(await rows("select draws, carried from team_draws")).toEqual([{ draws: 2, carried: false }]);
    expect(await rows("select count(*)::int n from draw_people")).toEqual([{ n: 1 }]);
  });

  it("can be rolled back and reapplied", async () => {
    await db.exec(`insert into projects (id, event_id, name, join_code, started) values ('bare', 'e', '', 'T8', false);
      update events set phase = 'teams'`);
    await db.exec(teams.rollback);
    expect(await rows("select phase::text from events")).toEqual([{ phase: "draft" }]);
    expect(await rows("select id from projects order by id")).toEqual([{ id: "old" }, { id: "p1" }, { id: "p2" }]);
    await db.exec(teams.rollback);
    await db.exec(teams.migration);
    expect(await rows("select count(*)::int n from projects where started")).toEqual([{ n: 3 }]);
  });
});
