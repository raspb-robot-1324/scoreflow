import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildResults } from "../scoring";
import { setStoreForTests, type Store } from "../store";
import { eventFixture, fullScores, person } from "../store/testing/fixtures";
import { createInMemorySupabase } from "../store/testing/supabase-in-memory";
import { saveScore } from "./judging";
import { createTeam, deleteTeamProject, joinTeam, leaveTeam } from "./membership";
import * as organizer from "./organizer";
import { saveFields } from "./projects";
import { castBallot } from "./voting";

/** This version can go online first: it then works like the one before it. */
describe.each([
  ["the teams migration", 2],
  ["the prize and teams migrations", 1],
])("a database still waiting for %s", (_name, migrations) => {
  let store: Store;
  beforeAll(async () => {
    store = (await createInMemorySupabase({ migrations })).store;
    setStoreForTests(store);
  });
  afterAll(() => setStoreForTests(null));

  it("runs an event from submissions to results", async () => {
    const event = eventFixture();
    await store.insertEvent(event);
    const fresh = async (id: string) => (await store.getUser(id))!;
    const ana = await person(store, "participant", event.id);
    const ben = await person(store, "participant", event.id);

    const team = await createTeam(ana, "Les Tuques");
    expect(await store.getProject(team.id)).toMatchObject({ name: "Les Tuques", started: true });
    await joinTeam(ben, team.joinCode);
    await saveFields(await fresh(ana.id), team.id, { tagline: "Warm" }, {});
    expect((await store.getProject(team.id))?.tagline).toBe("Warm");
    expect(await store.getDraw(team.id)).toBeNull();

    await leaveTeam(await fresh(ben.id), false);
    const spare = await createTeam(await fresh(ben.id), "Spare");
    await deleteTeamProject(await fresh(ben.id), spare.id, 1);
    expect((await fresh(ben.id)).projectId).toBeUndefined();

    await organizer.setPhase(event.id, "voting");
    const voter = await person(store, "voter", event.id);
    await castBallot(voter, [team.id]);
    const judge = await person(store, "judge", event.id);
    await store.addAssignments([{ judgeId: judge.id, projectId: team.id }]);
    await saveScore(judge, { projectId: team.id, scores: fullScores(8) });

    const snapshot = (await store.getSnapshot(event.id))!;
    expect(snapshot.draws).toEqual([]);
    expect(snapshot.projects).toHaveLength(1);
    expect(snapshot.judgeScores).toHaveLength(1);
    expect(snapshot.peerBallots).toHaveLength(1);
    expect(buildResults(snapshot)).toBeTruthy();
  });

  it("says what is missing when an organizer uses the new parts", async () => {
    const event = eventFixture();
    await store.insertEvent(event);
    const theme = (name: string) => ({ id: "", kind: "constraint" as const, nameFr: name, nameEn: name, textFr: "", textEn: "" });
    await expect(organizer.setPhase(event.id, "teams")).rejects.toThrow("TEAMS_NEED_MIGRATION");
    await expect(organizer.setThemes(event.id, [], [theme("a"), theme("b")])).rejects.toThrow(
      "TEAMS_NEED_MIGRATION",
    );
    expect((await store.getEvent(event.id))?.phase).toBe("submission");
  });
});
