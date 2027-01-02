import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { buildResults, prizeWinner } from "../../scoring";
import { setStoreForTests, type Store } from "../../store";
import {
  eventFixture,
  fullScores,
  person,
  projectFixture,
  STORES,
  together,
} from "../../store/testing/fixtures";
import type { EventConfig, EventPhase, Project, User } from "../../types";
import { saveScore } from "../judging";
import {
  createTeam,
  joinTeam,
  joinTrack,
  deleteTeamProject,
  leaveTeam,
  previewCode,
  register,
} from "../membership";
import * as organizer from "../organizer";
import { loadPrize, pickPrize } from "../prize";
import { addImage, saveFields } from "../projects";
import { castBallot } from "../voting";

const errorCode = (work: Promise<unknown>) =>
  work.then(
    () => "OK",
    (error: Error) => error.message,
  );

/** The event's rules, run against one store. Each store has its own test file so
 *  they run side by side. */
export function describeRules(index: number) {
  const [name, create] = STORES[index];
  describe(name, () => {
    let store: Store;
    let event: EventConfig;

    beforeAll(async () => {
      store = await create();
      setStoreForTests(store);
    });
    afterAll(() => setStoreForTests(null));
    beforeEach(async () => {
      event = eventFixture();
      await store.insertEvent(event);
    });

    afterEach(() => vi.unstubAllEnvs());
    const mainAdmin = async () => {
      const user = await person(store, "admin", event.id);
      vi.stubEnv("ORGANIZER_EMAIL", user.email);
      return user;
    };
    const phase = (next: EventPhase) => organizer.setPhase(event.id, next);
    const fresh = async (user: User) => (await store.getUser(user.id))!;
    const projects = (count: number, overrides: Partial<Project> = {}) =>
      together(count, async () => {
        const project = projectFixture(event.id, overrides);
        await store.insertProject(project);
        return project;
      });
    const ids = (list: Project[]) => list.map((p) => p.id);

    describe("events", () => {
      it("lets a practice run share the real event's name", async () => {
        const admin = await person(store, "admin", event.id);
        const name = `Rehearsal ${event.id.slice(-6)}`;
        const first = await organizer.createEvent(admin, { name });
        const second = await organizer.createEvent(admin, { name });
        expect(second.slug).toBe(`${first.slug}-2`);
        await organizer.updateEventDetails(second.id, { name, peerVoteLimit: 2 });
        await organizer.updateEventDetails(event.id, { name, peerVoteLimit: 3 });
        const slugs = (await store.listEvents()).map((e) => e.slug);
        expect(new Set(slugs).size).toBe(slugs.length);
      });
    });

    describe("codes", () => {
      it("puts each person in the track their code is for", async () => {
        const typed = ` ${event.judgeInviteCode.toLowerCase()} `;
        expect((await previewCode(typed)).role).toBe("judge");
        expect(JSON.stringify(await previewCode(typed))).not.toContain(
          event.organizerJoinCode,
        );

        const user = await register({
          name: "J",
          email: `${event.id}@x.co`,
          password: "long enough",
          code: typed,
        });
        expect(user).toMatchObject({ role: "judge", eventId: event.id });
      });

      it("creates no account when the code is wrong", async () => {
        const input = {
          name: "X",
          email: `x-${event.id}@x.co`,
          password: "long enough",
        };
        expect(await errorCode(register({ ...input, code: "HACK-NOPE" }))).toBe(
          "CODE_INVALID",
        );
        expect(await errorCode(register(input))).toBe("OK");
      });

      it("never accepts an unset organizer code", async () => {
        await store.updateEvent(event.id, { organizerJoinCode: "" });
        expect(await errorCode(previewCode(""))).toBe("CODE_INVALID");
        expect(await errorCode(previewCode("BHX-ORG"))).toBe("CODE_INVALID");
      });

      it("keeps people in their track, and lets organizers fix a wrong one", async () => {
        const admin = await person(store, "admin", event.id);
        const user = await person(store, "voter", event.id);
        expect(await errorCode(joinTrack(user, event.voterJoinCode))).toBe(
          "OK",
        );
        expect(await errorCode(joinTrack(user, event.judgeInviteCode))).toBe(
          "ALREADY_IN_TRACK",
        );
        await organizer.setRole(admin, event.id, user.id, "unassigned");
        const joined = await joinTrack(
          await fresh(user),
          event.judgeInviteCode,
        );
        expect(joined.role).toBe("judge");
        expect(
          await errorCode(
            organizer.setRole(admin, event.id, admin.id, "voter"),
          ),
        ).toBe("OWN_ROLE");
      });

      it("removes anyone but yourself, with everything that was theirs", async () => {
        const boss = await mainAdmin();
        const leaver = await person(store, "participant", event.id);
        const project = await createTeam(leaver, "Kept");
        const mate = await person(store, "participant", event.id);
        await joinTeam(mate, project.joinCode);
        const voter = await person(store, "voter", event.id);
        const judge = await person(store, "judge", event.id);
        const other = await person(store, "admin", event.id);
        const theirs = eventFixture({ ownerId: other.id });
        await store.insertEvent(theirs);
        await organizer.assignJudge(judge.id, project.id);
        await phase("voting");
        await store.saveBallot({
          voterId: voter.id,
          eventId: event.id,
          projectIds: [project.id],
          submittedAt: new Date().toISOString(),
        });
        await saveScore(judge, { projectId: project.id, scores: fullScores(7) });
        const before = (await store.getSnapshot(event.id))!;
        expect([before.peerBallots, before.judgeScores, before.assignments].map((l) => l.length)).toEqual([1, 1, 1]);

        const remove = (user: User) => errorCode(organizer.removePerson(boss, event.id, user.id));
        expect(await remove(boss)).toBe("OWN_ACCOUNT");
        for (const user of [leaver, voter, judge, other]) {
          expect(await remove(user)).toBe("OK");
          expect(await store.getUser(user.id)).toBeNull();
          expect(await remove(user)).toBe("USER_NOT_FOUND");
        }

        const after = (await store.getSnapshot(event.id))!;
        expect([after.peerBallots, after.judgeScores, after.assignments]).toEqual([[], [], []]);
        expect(after.projects.map((p) => p.id)).toEqual([project.id]);
        expect((await store.listMembers([project.id])).map((m) => m.id)).toEqual([mate.id]);
        // The event they created carries on without them.
        expect((await store.getEvent(theirs.id))?.name).toBe(theirs.name);
        // The email is free again, with none of the old account's rights.
        const again = await register({ name: "Back", email: other.email, password: "long enough" });
        expect(again).toMatchObject({ role: "unassigned" });
      });

      it("creates organizers, and never takes over an account that exists", async () => {
        const boss = await mainAdmin();
        const email = `org-${event.id}@example.com`;
        const made = await organizer.createOrganizer(boss, event.id, { name: "New", email });
        const id = await store.verifyPassword(email, made.password);
        expect(await store.getUser(id)).toMatchObject({ name: "New", role: "admin", eventId: event.id });

        const voter = await person(store, "voter", event.id);
        const attempt = organizer.createOrganizer(boss, event.id, { name: "Me", email: voter.email });
        expect(await errorCode(attempt)).toBe("EMAIL_TAKEN");
        expect(await fresh(voter)).toEqual(voter);
        expect(await store.verifyPassword(voter.email, "correct horse")).toBe(voter.id);
      });

      it("lets only the main admin manage organizers", async () => {
        const boss = await mainAdmin();
        const second = await person(store, "admin", event.id);
        const third = await person(store, "admin", event.id);
        const voter = await person(store, "voter", event.id);
        const attempts = (by: User) => [
          () => organizer.createOrganizer(by, event.id, { name: "X", email: `x-${event.id}@example.com` }),
          () => organizer.setRole(by, event.id, voter.id, "admin"),
          () => organizer.setRole(by, event.id, third.id, "voter"),
          () => organizer.resetPassword(by, event.id, third.id),
          () => organizer.removePerson(by, event.id, third.id),
        ];
        for (const attempt of [
          ...attempts(second),
          () => organizer.resetPassword(second, event.id, boss.id),
          () => organizer.setRole(second, event.id, boss.id, "voter"),
          () => organizer.removePerson(second, event.id, boss.id),
        ]) {
          expect(await errorCode(attempt())).toBe("MAIN_ADMIN_ONLY");
        }
        expect(await store.verifyPassword(boss.email, "correct horse")).toBe(boss.id);
        // Everyone else is still any organizer's job, and so is their own password.
        expect(await errorCode(organizer.setRole(second, event.id, voter.id, "judge"))).toBe("OK");
        expect(await errorCode(organizer.resetPassword(second, event.id, voter.id))).toBe("OK");
        expect(await errorCode(organizer.resetPassword(second, event.id, second.id))).toBe("OK");
        // The email alone isn't enough, and without the setting nobody is the main admin.
        expect(organizer.isMainAdmin({ ...boss, role: "voter" })).toBe(false);
        vi.stubEnv("ORGANIZER_EMAIL", "");
        expect(await errorCode(attempts(boss)[0]())).toBe("MAIN_ADMIN_ONLY");
        vi.stubEnv("ORGANIZER_EMAIL", boss.email.toUpperCase());
        for (const attempt of attempts(boss)) expect(await errorCode(attempt())).toBe("OK");
      });

      it("hides accounts from other events, like the check-in desk's", async () => {
        const admin = await person(store, "admin", event.id);
        const outsider = await person(store, "unassigned");
        expect(
          await errorCode(organizer.resetPassword(admin, event.id, outsider.id)),
        ).toBe("USER_NOT_FOUND");
        expect(
          await errorCode(
            organizer.setRole(admin, event.id, outsider.id, "voter"),
          ),
        ).toBe("USER_NOT_FOUND");
        expect(await errorCode(organizer.removePerson(admin, event.id, outsider.id))).toBe("USER_NOT_FOUND");
        expect(await store.getUser(outsider.id)).not.toBeNull();
      });
    });

    describe("teams", () => {
      it("never exceeds four people, even when everyone joins at once", async () => {
        const captain = await person(store, "participant", event.id);
        const project = await createTeam(captain, "Team");
        const others = await together(8, () =>
          person(store, "participant", event.id),
        );
        const results = await Promise.all(
          others.map((user) => errorCode(joinTeam(user, project.joinCode))),
        );
        const members = await store.listMembers([project.id]);
        expect(members.length).toBeLessThanOrEqual(4);
        expect(results.filter((r) => r === "OK")).toHaveLength(
          members.length - 1,
        );
        expect(new Set(results)).toEqual(
          new Set(["OK", "TEAM_FULL"].filter((r) => results.includes(r))),
        );
      });

      it("creates one team from a double tap", async () => {
        const user = await person(store, "participant", event.id);
        const results = await together(3, () =>
          errorCode(createTeam(user, "Team")),
        );
        expect(results.sort()).toEqual([
          "ALREADY_ON_TEAM",
          "ALREADY_ON_TEAM",
          "OK",
        ]);
        expect(await store.listProjects(event.id)).toHaveLength(1);
      });

      it("accepts the code however it is typed", async () => {
        const project = await createTeam(
          await person(store, "participant", event.id),
          "Team",
        );
        const typed = project.joinCode.replace("TEAM-", "").toLowerCase();
        const friend = await person(store, "participant", event.id);
        expect((await joinTeam(friend, typed)).id).toBe(project.id);
      });

      describe("deleting a project", () => {
        let project: Project;
        let owner: User;
        let friend: User;
        const remove = async (who: User, teamSize: number, id = project.id) =>
          errorCode(deleteTeamProject(await fresh(who), id, teamSize));
        beforeEach(async () => {
          // The friend signed up first: owning a project isn't about that.
          friend = await person(store, "participant", event.id);
          owner = await person(store, "participant", event.id);
          project = await createTeam(owner, "Team");
          await joinTeam(friend, project.joinCode);
        });

        it("is for its owner only", async () => {
          const stranger = await person(store, "participant", event.id);
          await createTeam(stranger, "Another");
          expect((await store.getProject(project.id))?.ownerId).toBe(owner.id);
          expect(await remove(friend, 2)).toBe("OWNER_ONLY");
          expect(await remove(stranger, 2)).toBe("OWNER_ONLY");
          expect(await remove(await person(store, "voter", event.id), 2)).toBe("PRESENTERS_ONLY");
          expect(await remove(owner, 2)).toBe("OK");
          expect(await store.getProject(project.id)).toBeNull();
          expect(await remove(owner, 2)).toBe("PROJECT_NOT_FOUND");
          // Everyone can start again.
          expect(await errorCode(createTeam(await fresh(owner), "Second try"))).toBe("OK");
          expect(await errorCode(createTeam(await fresh(friend), "My own"))).toBe("OK");
          expect(await store.listProjects(event.id)).toHaveLength(3);
        });

        it("stops when the team isn't the one they were shown", async () => {
          expect(await remove(owner, 1)).toBe("TEAM_CHANGED");
          expect(await store.getProject(project.id)).not.toBeNull();
        });

        it("stops once submissions close", async () => {
          await phase("voting");
          expect(await remove(owner, 2)).toBe("SUBMISSIONS_CLOSED");
          expect(await store.getProject(project.id)).not.toBeNull();
        });

        it("passes to a teammate when the owner leaves", async () => {
          await leaveTeam(await fresh(owner));
          expect(await remove(owner, 1)).toBe("OWNER_ONLY");
          expect(await remove(friend, 1)).toBe("OK");
        });

        it("never happens by leaving", async () => {
          await leaveTeam(await fresh(friend));
          // Their page may still show the teammate who just left.
          expect(await errorCode(leaveTeam(await fresh(owner)))).toBe("TEAM_CHANGED");
          expect(await store.getProject(project.id)).not.toBeNull();
          expect((await fresh(owner)).projectId).toBe(project.id);
        });

        it("stays deleted while teammates are saving", async () => {
          const [writer, boss] = [await fresh(friend), await fresh(owner)];
          const results = await Promise.all([
            ...Array.from({ length: 5 }, (_, i) =>
              errorCode(saveFields(writer, project.id, { tagline: `Draft ${i}` }, {})),
            ),
            errorCode(deleteTeamProject(boss, project.id, 2)),
          ]);
          expect(results.at(-1)).toBe("OK");
          for (const result of results) expect(["OK", "PROJECT_NOT_FOUND"]).toContain(result);
          expect(await store.getProject(project.id)).toBeNull();
        });
      });
    });

    describe("project edits", () => {
      let project: Project;
      let user: User;
      beforeEach(async () => {
        const created = await person(store, "participant", event.id);
        project = await createTeam(created, "Team");
        user = await fresh(created);
      });

      it("keeps every teammate's simultaneous edits to different fields", async () => {
        const fields = [
          "tagline",
          "description",
          "inspiration",
          "challenges",
        ] as const;
        await Promise.all(
          fields.map((field) =>
            saveFields(
              user,
              project.id,
              { [field]: `new ${field}` },
              { [field]: "" },
            ),
          ),
        );
        const saved = (await store.getProject(project.id))!;
        for (const field of fields) expect(saved[field]).toBe(`new ${field}`);
      });

      it("asks instead of overwriting when both changed the same field", async () => {
        await saveFields(
          user,
          project.id,
          { tagline: "mine" },
          { tagline: "" },
        );
        const clash = saveFields(
          user,
          project.id,
          { tagline: "theirs" },
          { tagline: "" },
        );
        await expect(clash).rejects.toMatchObject({
          code: "EDIT_CONFLICT",
          details: { current: { tagline: "mine" } },
        });
        expect((await store.getProject(project.id))?.tagline).toBe("mine");
      });

      it("keeps every photo uploaded at the same time, up to six", async () => {
        const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]);
        const results = await together(7, () =>
          errorCode(addImage(user, project.id, png)),
        );
        expect(
          results.filter((r) => r === "IMAGE_LIMIT").length,
        ).toBeGreaterThanOrEqual(1);
        expect((await store.getProject(project.id))?.imageUrls.length).toBe(
          results.filter((r) => r === "OK").length,
        );
        expect(
          await errorCode(
            addImage(user, project.id, new TextEncoder().encode("<svg/>")),
          ),
        ).not.toBe("OK");
      });

      it("stops at the deadline and keeps strangers out", async () => {
        const stranger = await person(store, "participant", event.id);
        const save = (who: User) =>
          errorCode(saveFields(who, project.id, { tagline: "x" }, {}));
        expect(await save(stranger)).toBe("FORBIDDEN");
        await phase("voting");
        expect(await save(user)).toBe("SUBMISSIONS_CLOSED");
        expect(await save(await person(store, "admin", event.id))).toBe("OK");
      });
    });

    describe("voting", () => {
      it("keeps every ballot when the whole room votes at once", async () => {
        const [a, b, c, d] = ids(await projects(4));
        await phase("voting");
        const voters = await together(40, () =>
          person(store, "voter", event.id),
        );
        await Promise.all(
          voters.map((voter, i) =>
            castBallot(voter, i % 2 ? [a, b, c] : [b, c, d]),
          ),
        );
        const { publicChoice } = buildResults(
          (await store.getSnapshot(event.id))!,
        );
        const votes = Object.fromEntries(
          publicChoice.map((e) => [e.projectId, e.peerVotes]),
        );
        expect(votes).toEqual({ [a]: 20, [b]: 40, [c]: 40, [d]: 20 });
        const points = Object.fromEntries(
          publicChoice.map((e) => [e.projectId, e.peerPoints]),
        );
        expect(points).toEqual({ [a]: 60, [b]: 100, [c]: 60, [d]: 20 });
      });

      it("keeps the order, and counts a new order", async () => {
        const [a, b, c] = ids(await projects(3));
        await phase("voting");
        const voter = await person(store, "voter", event.id);
        const points = async () => {
          const { publicChoice } = buildResults((await store.getSnapshot(event.id))!);
          return [a, b, c].map((id) => publicChoice.find((e) => e.projectId === id)?.peerPoints);
        };
        await castBallot(voter, [c, a, b]);
        expect((await store.getBallot(voter.id, event.id))?.projectIds).toEqual([c, a, b]);
        expect(await points()).toEqual([2, 1, 3]);
        await castBallot(voter, [b, a, c]);
        expect((await store.getBallot(voter.id, event.id))?.projectIds).toEqual([b, a, c]);
        expect(await points()).toEqual([2, 3, 1]);
      });

      it("checks every rule", async () => {
        const list = await projects(4);
        const [a, b, c, d] = ids(list);
        const voter = await person(store, "voter", event.id);
        expect(await errorCode(castBallot(voter, [a, b, c]))).toBe(
          "VOTING_CLOSED",
        );
        await phase("voting");
        expect(await errorCode(castBallot(voter, [a, b]))).toBe(
          "BALLOT_WRONG_COUNT",
        );
        expect(await errorCode(castBallot(voter, [a, a, b]))).toBe(
          "BALLOT_DUPLICATE",
        );
        expect(await errorCode(castBallot(voter, [a, b, "nope"]))).toBe(
          "BALLOT_PROJECT_GONE",
        );
        await organizer.setVeto(d, true, "Off topic");
        expect(await errorCode(castBallot(voter, [a, b, d]))).toBe(
          "BALLOT_PROJECT_GONE",
        );
        expect(await errorCode(castBallot(voter, [a, b, c]))).toBe("OK");
        const presenter = await person(store, "participant", event.id);
        expect(await errorCode(castBallot(presenter, [a, b, c]))).toBe(
          "VOTERS_ONLY",
        );
      });

      it("works with fewer projects than picks", async () => {
        const [only] = ids(await projects(1));
        await phase("voting");
        const voter = await person(store, "voter", event.id);
        expect(await errorCode(castBallot(voter, [only]))).toBe("OK");
      });
    });

    describe("judging", () => {
      it("follows the number of judges per project, up and down", async () => {
        const list = await projects(6);
        const [scoredId, ...others] = ids(list);
        const judges = await together(3, () => person(store, "judge", event.id));
        const boss = await person(store, "admin", event.id);
        const judgesOn = async (id: string) =>
          (await store.getSnapshot(event.id))!.assignments.filter((a) => a.projectId === id).length;

        expect(await organizer.shareOutProjects(event.id, 3)).toEqual({ perProject: 3, above: 0 });
        await phase("voting");
        for (const judge of judges) {
          await saveScore(judge, { projectId: scoredId, scores: fullScores(7) });
        }
        await organizer.assignJudge(boss.id, others[0]);

        // Everyone already scored the first project, so it keeps all three.
        expect(await organizer.shareOutProjects(event.id, 1)).toEqual({ perProject: 1, above: 1 });
        expect(await judgesOn(scoredId)).toBe(3);
        expect(await Promise.all(others.map(judgesOn))).toEqual(others.map(() => 1));
        expect(await store.listAssignmentsForJudge(boss.id)).toHaveLength(1);

        expect(await organizer.shareOutProjects(event.id, 2)).toEqual({ perProject: 2, above: 1 });
        expect(await Promise.all(others.map(judgesOn))).toEqual(others.map(() => 2));

        // A judge who changes role hands their projects to the others.
        await organizer.setRole(boss, event.id, judges[0].id, "voter");
        expect(await organizer.shareOutProjects(event.id, 5)).toMatchObject({ perProject: 2 });
        expect(await store.listAssignmentsForJudge(judges[0].id)).toEqual([]);
        for (const judge of judges.slice(1)) {
          expect(await store.listAssignmentsForJudge(judge.id)).toHaveLength(6);
        }
        const { judges: ranking } = buildResults((await store.getSnapshot(event.id))!);
        expect(ranking.find((e) => e.projectId === scoredId)?.judgeScore).toBe(70);
      });

      it("keeps every score when all judges save at once", async () => {
        const list = await projects(5);
        const judges = await together(6, () =>
          person(store, "judge", event.id),
        );
        await organizer.shareOutProjects(event.id, 6);
        await phase("judging");
        await Promise.all(
          judges.flatMap((judge) =>
            list.map((p) =>
              saveScore(judge, { projectId: p.id, scores: fullScores(8) }),
            ),
          ),
        );
        const { judges: ranking } = buildResults(
          (await store.getSnapshot(event.id))!,
        );
        expect(
          ranking.map((e) => [e.judgesCompleted, e.judgeScore, e.rank, e.tied]),
        ).toEqual(Array(5).fill([6, 80, 1, true]));
      });

      it("checks every rule", async () => {
        const [project, other] = await projects(2);
        const judge = await person(store, "judge", event.id);
        await organizer.assignJudge(judge.id, project.id);
        const save = (projectId: string, scores = fullScores(5), who = judge) =>
          errorCode(saveScore(who, { projectId, scores }));
        expect(await save(project.id)).toBe("JUDGING_CLOSED");
        await phase("judging");
        expect(await save(other.id)).toBe("NOT_ASSIGNED");
        expect(await save(project.id, { impact: 5 })).toBe("SCORE_INCOMPLETE");
        expect(await save(project.id, fullScores(11))).toBe(
          "SCORE_OUT_OF_RANGE",
        );
        expect(await save(project.id, fullScores(0))).toBe("OK");
        expect(
          await save(
            project.id,
            fullScores(5),
            await person(store, "voter", event.id),
          ),
        ).toBe("JUDGES_ONLY");
        await organizer.setVeto(project.id, true);
        expect(await save(project.id)).toBe("PROJECT_DISQUALIFIED");
      });
    });

    // Without its migration the prize doesn't exist yet, and nothing else breaks.
    const hasPrize = index !== 1;
    it.runIf(!hasPrize)("shows no prize before its migration, and still replaces codes", async () => {
      expect((await store.getEvent(event.id))?.entrepreneurJoinCode).toBe("");
      expect(await errorCode(previewCode(event.entrepreneurJoinCode))).toBe("CODE_INVALID");
      expect(await loadPrize(event)).toMatchObject({ winner: null });
      expect((await store.getSnapshot(event.id))?.prizePick).toBeNull();
      await organizer.regenerateCodes(event.id);
      const after = (await store.getEvent(event.id))!;
      expect(after.voterJoinCode).not.toBe(event.voterJoinCode);
      expect(after.judgeInviteCode).not.toBe(event.judgeInviteCode);
    });

    describe.runIf(hasPrize)("the entrepreneurship prize", () => {
      const join = (name: string) =>
        register({
          name,
          email: `${name}-${event.id}@x.co`,
          password: "long enough",
          code: event.entrepreneurJoinCode,
        });
      const winner = async () => {
        const snapshot = (await store.getSnapshot(event.id))!;
        const id = prizeWinner(snapshot)?.id;
        expect((await loadPrize(snapshot.event)).winner?.id).toBe(id);
        return id;
      };

      it("has its own code, replaced with the others", async () => {
        expect(await join("ana")).toMatchObject({ role: "entrepreneur", eventId: event.id });
        await organizer.regenerateCodes(event.id);
        expect((await store.getEvent(event.id))?.entrepreneurJoinCode).toMatch(/^ENTRE-/);
        expect(await errorCode(join("bo"))).toBe("CODE_INVALID");
      });

      it("is one choice for the whole team: the last one", async () => {
        const [a, b] = ids(await projects(2));
        const [ana, bo] = [await join("ana"), await join("bo")];
        await phase("voting");
        expect(await winner()).toBeUndefined();
        await pickPrize(ana, a);
        expect(await winner()).toBe(a);
        await phase("judging");
        await pickPrize(bo, b);
        expect(await winner()).toBe(b);
        expect((await loadPrize(event)).author?.id).toBe(bo.id);
      });

      it("changes neither ranking", async () => {
        const [a, b] = ids(await projects(2));
        const ana = await join("ana");
        await phase("voting");
        const before = buildResults((await store.getSnapshot(event.id))!);
        await pickPrize(ana, a);
        await pickPrize(ana, b);
        expect(buildResults((await store.getSnapshot(event.id))!)).toEqual(before);
      });

      it("checks every rule", async () => {
        const [a, b] = ids(await projects(2));
        const ana = await join("ana");
        const pick = (user: User, id: string) => errorCode(pickPrize(user, id));
        expect(await pick(ana, a)).toBe("PRIZE_CLOSED");
        await phase("voting");
        for (const role of ["participant", "voter", "judge", "admin"] as const) {
          expect(await pick(await person(store, role, event.id), a)).toBe("ENTREPRENEURS_ONLY");
        }
        expect(await pick(ana, "nope")).toBe("PROJECT_NOT_FOUND");
        const elsewhere = eventFixture({ phase: "voting" });
        await store.insertEvent(elsewhere);
        const foreign = projectFixture(elsewhere.id);
        await store.insertProject(foreign);
        expect(await pick(ana, foreign.id)).toBe("PROJECT_NOT_FOUND");
        await organizer.setVeto(b, true);
        expect(await pick(ana, b)).toBe("PROJECT_DISQUALIFIED");
        expect(await errorCode(castBallot(ana, [a]))).toBe("VOTERS_ONLY");
        expect(await errorCode(saveScore(ana, { projectId: a, scores: fullScores(5) }))).toBe("JUDGES_ONLY");
        expect(await pick(ana, a)).toBe("OK");
        await phase("closed");
        expect(await pick(ana, a)).toBe("PRIZE_CLOSED");
        expect(await winner()).toBe(a);
      });

      it("goes to nobody once its project or its author is out", async () => {
        const [a, b] = ids(await projects(2));
        const admin = await person(store, "admin", event.id);
        const ana = await join("ana");
        await phase("voting");
        await pickPrize(ana, a);
        await organizer.setVeto(a, true);
        expect(await winner()).toBeUndefined();
        expect((await loadPrize(event)).lost).toBe(true);
        await organizer.setVeto(a, false);
        expect(await winner()).toBe(a);
        await organizer.deleteProject(a);
        expect(await store.getPrizePick(event.id)).toBeNull();
        await pickPrize(ana, b);
        await organizer.setRole(admin, event.id, ana.id, "voter");
        expect(await winner()).toBeUndefined();
        await organizer.removePerson(admin, event.id, ana.id);
        expect(await store.getPrizePick(event.id)).toBeNull();
      });
    });

    describe("organizers", () => {
      it("numbers booths without repeating one", async () => {
        const [first] = await projects(4);
        await organizer.setBooth(first.id, "2");
        expect(await organizer.numberBooths(event.id)).toEqual({ assigned: 3 });
        const booths = (await store.listProjects(event.id)).map(
          (p) => p.boothNumber,
        );
        expect(booths.sort()).toEqual(["1", "2", "3", "4"]);
        const [, second] = await store.listProjects(event.id);
        const taken = (await store.listProjects(event.id)).find(
          (p) => p.id !== second.id,
        )!;
        expect(
          await errorCode(organizer.setBooth(second.id, taken.boothNumber!)),
        ).toBe("BOOTH_TAKEN");
      });

      it("asks before changing the rubric under existing scores", async () => {
        const [project] = await projects(1);
        const judge = await person(store, "judge", event.id);
        await organizer.assignJudge(judge.id, project.id);
        await phase("judging");
        await saveScore(judge, {
          projectId: project.id,
          scores: fullScores(5),
        });
        const reworded = event.rubric.map((c) => ({
          ...c,
          description: "Clearer",
        }));
        expect(await errorCode(organizer.setRubric(event.id, reworded))).toBe(
          "OK",
        );
        const shorter = event.rubric.slice(1);
        expect(await errorCode(organizer.setRubric(event.id, shorter))).toBe(
          "RUBRIC_HAS_SCORES",
        );
        expect(
          await errorCode(
            organizer.setRubric(event.id, shorter, { evenWithScores: true }),
          ),
        ).toBe("OK");
      });

      it("sets and clears the countdown", async () => {
        const quiet = vi
          .spyOn(console, "error")
          .mockImplementation(() => undefined);
        const endsAt = "2027-01-09T12:00:00.000Z";
        const result = await errorCode(organizer.setTimer(event.id, endsAt));
        if (name === "Supabase before the migration") {
          expect(result).toBe("TIMER_NEEDS_MIGRATION");
        } else {
          const saved = await store.getEvent(event.id);
          expect(new Date(saved!.phaseEndsAt!).toISOString()).toBe(endsAt);
        }
        // Changing phase must work either way, and drops the old end time.
        await phase("voting");
        const after = await store.getEvent(event.id);
        expect(after).toMatchObject({ phase: "voting" });
        expect(after!.phaseEndsAt || undefined).toBeUndefined();
        quiet.mockRestore();
      });
    });
  });
}
