import { describe, expect, it } from "vitest";
import { compareBooths, shareProjects } from "./assign";
import { makeOrganizerCode, makeTeamCode, slugify } from "./codes";
import { missingItems } from "./completeness";
import { AppError, isAppError } from "./errors";
import { primaryEvent, publicEvent } from "./events";
import {
  canBrowseProjects,
  canEditSubmissions,
  canFormTeams,
  canPickPrize,
  canScore,
  canSeeResults,
  canVote,
} from "./phase-access";
import { limitAttempts } from "./rate-limit";
import { adminSchema, saveFieldsSchema } from "./schemas";
import { buildResults, computeJudgeScore, defaultRubric, prizeWinner } from "./scoring";
import { tally, warningsFor } from "./preflight";
import { createSeedData } from "./seed";
import {
  createSessionToken,
  readSessionToken,
  SESSION_MAX_AGE_SECONDS,
} from "./session-token";
import { eventFixture, projectFixture } from "./store/testing/fixtures";
import { type EventConfig, PHASES, type EventSnapshot } from "./types";
import { normalizeUrl } from "./url";
import { parseGitHubUrl } from "./validators/github-url";
import { isLocalHostname, isPrivateAddress } from "./validators/network";
import { editorProject, projectDetail, projectSummary } from "./views";

describe("sessions", () => {
  const token = createSessionToken("user-1", "key", 1_000_000);
  it("reads back its own tokens", () => {
    expect(readSessionToken(token, "key", 1_000_000)).toBe("user-1");
  });
  it("rejects forged, foreign, expired and malformed tokens", () => {
    const [, issued, signature] = token.split(".");
    const forged = `${Buffer.from("admin").toString("base64url")}.${issued}.${signature}`;
    expect(readSessionToken(forged, "key", 1_000_000)).toBeNull();
    expect(readSessionToken(token, "other key", 1_000_000)).toBeNull();
    const later = 1_000_000 + (SESSION_MAX_AGE_SECONDS + 5) * 1000;
    expect(readSessionToken(token, "key", later)).toBeNull();
    for (const junk of [undefined, "", "user-1", "a.b.c", "a.b", "...."]) {
      expect(readSessionToken(junk, "key")).toBeNull();
    }
  });
});

describe("who can do what, when", () => {
  const allowed = (
    check: typeof canVote,
    role: "participant" | "voter" | "judge" | "entrepreneur" | "admin",
  ) => PHASES.filter((phase) => check(phase, { role }));
  it("follows the phases", () => {
    expect(allowed(canVote, "voter")).toEqual(["voting"]);
    expect(allowed(canVote, "admin")).toEqual([]);
    expect(allowed(canScore, "judge")).toEqual(["voting", "judging"]);
    expect(allowed(canScore, "voter")).toEqual([]);
    expect(allowed(canPickPrize, "entrepreneur")).toEqual(["voting", "judging"]);
    for (const other of ["participant", "voter", "judge", "admin"] as const) {
      expect(allowed(canPickPrize, other)).toEqual([]);
    }
    for (const check of [canVote, canScore, canEditSubmissions]) {
      expect(allowed(check, "entrepreneur")).toEqual([]);
    }
    expect(canSeeResults({ role: "entrepreneur" })).toBe(false);
    expect(allowed(canEditSubmissions, "participant")).toEqual(["submission"]);
    expect(allowed(canEditSubmissions, "admin")).toEqual(PHASES);
    expect(allowed(canBrowseProjects, "judge")).toEqual([
      "draft",
      "teams",
      "submission",
      "voting",
      "judging",
    ]);
    expect(PHASES.filter(canFormTeams)).toEqual(["teams", "submission"]);
    expect(PHASES.filter((phase) => canBrowseProjects(phase, null))).toEqual([
      "submission",
      "voting",
      "judging",
    ]);
  });
});

describe("results", () => {
  const rubric = defaultRubric();
  const all = (value: number) =>
    Object.fromEntries(rubric.map((c) => [c.id, value]));
  const event = eventFixture({ rubric, phase: "judging" });
  const [a, b, c, d] = ["A", "B", "C", "D"].map((name) =>
    projectFixture(event.id, { id: name, name }),
  );
  const snapshot = (overrides: Partial<EventSnapshot>): EventSnapshot => ({
    event,
    users: [
      { id: "j1", name: "", email: "", role: "judge" },
      { id: "j2", name: "", email: "", role: "judge" },
      { id: "v1", name: "", email: "", role: "voter" },
      { id: "v2", name: "", email: "", role: "voter" },
      { id: "p1", name: "", email: "", role: "participant" },
    ],
    projects: [a, b, c, d],
    peerBallots: [],
    assignments: [],
    judgeScores: [],
    teams: [],
    draws: [],
    prizePick: null,
    ...overrides,
  });
  const score = (judgeId: string, projectId: string, value: number) => ({
    judgeId,
    projectId,
    scores: all(value),
    submittedAt: "",
  });

  it("weighs criteria and scales to 100", () => {
    expect(computeJudgeScore(all(10), rubric)).toBeCloseTo(100);
    expect(computeJudgeScore(all(0), rubric)).toBe(0);
    expect(computeJudgeScore({ ...all(0), impact: 10 }, rubric)).toBeCloseTo(
      (1.25 / 5.25) * 100,
    );
  });
  it("gives equal scores the same rank and skips the next one", () => {
    const { judges } = buildResults(
      snapshot({
        judgeScores: [
          score("j1", "A", 8),
          score("j2", "B", 8),
          score("j1", "C", 7),
        ],
      }),
    );
    expect(judges.map((e) => [e.projectId, e.rank, e.tied])).toEqual([
      ["A", 1, true],
      ["B", 1, true],
      ["C", 3, false],
      ["D", null, false],
    ]);
  });
  it("leaves disqualified projects out of the ranking", () => {
    const { judges } = buildResults(
      snapshot({
        projects: [{ ...a, vetoed: true }, b],
        judgeScores: [score("j1", "A", 10), score("j1", "B", 5)],
      }),
    );
    expect(judges.map((e) => [e.projectId, e.rank])).toEqual([
      ["B", 1],
      ["A", null],
    ]);
  });
  it("counts only ballots from voters and scores from judges", () => {
    const ballot = (voterId: string) => ({
      voterId,
      eventId: event.id,
      projectIds: ["A"],
      submittedAt: "",
    });
    const { judges, publicChoice } = buildResults(
      snapshot({
        peerBallots: [ballot("v1"), ballot("v2"), ballot("p1")],
        judgeScores: [score("v1", "A", 10)],
      }),
    );
    expect(publicChoice[0]).toMatchObject({ projectId: "A", peerVotes: 2 });
    expect(judges.every((e) => e.judgesCompleted === 0)).toBe(true);
  });
  it("gives the prize to the team's choice, unless it's out or its author is", () => {
    const team = { id: "e1", name: "", email: "", role: "entrepreneur" as const, eventId: event.id };
    const prizePick = { eventId: event.id, projectId: "A", pickedBy: "e1", pickedAt: "" };
    const winner = (overrides: Partial<EventSnapshot>) =>
      prizeWinner(snapshot({ users: [team], prizePick, ...overrides }))?.id;
    expect(winner({})).toBe("A");
    expect(winner({ prizePick: null })).toBeUndefined();
    expect(winner({ projects: [{ ...a, vetoed: true }, b] })).toBeUndefined();
    expect(winner({ users: [{ ...team, role: "voter" }] })).toBeUndefined();
    expect(winner({ users: [{ ...team, eventId: "other" }] })).toBeUndefined();
  });
  describe("a ranked ballot", () => {
    const points = (ballots: string[][], overrides: Partial<EventSnapshot> = {}) => {
      const voters = ballots.map((_, i) => ({ id: `voter-${i}`, name: "", email: "", role: "voter" as const }));
      const { publicChoice } = buildResults(
        snapshot({
          users: voters,
          peerBallots: ballots.map((projectIds, i) => ({ voterId: voters[i].id, eventId: event.id, projectIds, submittedAt: "" })),
          ...overrides,
        }),
      );
      return Object.fromEntries(publicChoice.map((e) => [e.projectId, [e.peerPoints, e.peerVotes, e.rank]]));
    };
    it("gives 3, 2 and 1 points, added up across voters", () => {
      expect(points([["A", "B", "C"], ["B", "A", "D"], ["B", "C", "A"]])).toEqual({
        B: [8, 3, 1],
        A: [6, 3, 2],
        C: [3, 2, 3],
        D: [1, 1, 4],
      });
    });
    it("ranks by points, not by number of ballots", () => {
      const result = points([["A", "B", "C"], ["A", "B", "C"], ["D", "C", "B"]]);
      expect(result.A).toEqual([6, 2, 1]);
      expect(result.B).toEqual([5, 3, 2]);
    });
    it("moves picks up when one is disqualified or deleted", () => {
      expect(points([["A", "B", "C"]], { projects: [{ ...a, vetoed: true }, b, c] })).toEqual({
        B: [3, 1, 1],
        C: [2, 1, 2],
        A: [0, 0, null],
      });
      expect(points([["A", "B", "C"]], { projects: [b, c] })).toEqual({ B: [3, 1, 1], C: [2, 1, 2] });
    });
    it("follows the number of picks per ballot", () => {
      const limit = (peerVoteLimit: number) => ({ event: { ...event, peerVoteLimit } });
      expect(points([["A", "B"]], limit(5))).toMatchObject({ A: [5, 1, 1], B: [4, 1, 2] });
      // Lowered after someone voted: everyone's extra picks stop counting.
      expect(points([["A", "B", "C"]], limit(1))).toMatchObject({ A: [1, 1, 1], B: [0, 0, null] });
    });
  });
  it("never mixes public votes into the judges' score", () => {
    const base = snapshot({ judgeScores: [score("j1", "B", 9)] });
    const voted = {
      ...base,
      peerBallots: [
        {
          voterId: "v1",
          eventId: event.id,
          projectIds: ["A"],
          submittedAt: "",
        },
      ],
    };
    const scores = (s: EventSnapshot) =>
      buildResults(s).judges.map((e) => [e.projectId, e.judgeScore]);
    expect(scores(voted)).toEqual(scores(base));
  });
});

describe("sharing projects between judges", () => {
  type Pair = { judgeId: string; projectId: string };
  const ids = (letter: string, n: number) => Array.from({ length: n }, (_, i) => `${letter}${i}`);
  const share = (projects: string[], judges: string[], current: Pair[], perProject: number, fixed: Pair[] = []) => {
    const { add, remove } = shareProjects({ projectIds: projects, judgeIds: judges, current, fixed, perProject });
    const gone = new Set(remove.map((a) => `${a.judgeId}/${a.projectId}`));
    const after = [...current.filter((a) => !gone.has(`${a.judgeId}/${a.projectId}`)), ...add];
    const per = (key: keyof Pair, list: string[]) => list.map((id) => after.filter((a) => a[key] === id).length);
    return { add, remove, after, judges: per("projectId", projects), work: per("judgeId", judges) };
  };
  const gap = (work: number[]) => Math.max(...work) - Math.min(...work);
  const projects = ids("p", 11);
  const judges = ids("j", 4);

  it("reaches the number, evenly, without repeats", () => {
    const result = share(projects, judges, [], 3);
    expect(result.judges).toEqual(Array(11).fill(3));
    expect(new Set(result.after.map((a) => `${a.judgeId}/${a.projectId}`)).size).toBe(33);
    expect(gap(result.work)).toBeLessThanOrEqual(1);
  });
  it.each([[3, 1], [3, 2], [1, 3], [4, 2]])("going from %i to %i judges changes every project", (from, to) => {
    const { after } = share(projects, judges, [], from);
    const result = share(projects, judges, after, to);
    expect(result.judges).toEqual(Array(11).fill(to));
    expect(gap(result.work)).toBeLessThanOrEqual(1);
    // Only what the new number needs.
    expect(result.add.length + result.remove.length).toBe(11 * Math.abs(from - to));
  });
  it("changes nothing when repeated", () => {
    const { after } = share(projects, judges, [], 2);
    expect(share(projects, judges, after, 2)).toMatchObject({ add: [], remove: [] });
  });
  it("gives a judge who joins late a fair part", () => {
    const { after } = share(projects, judges, [], 3);
    const result = share(projects, [...judges, "late"], after, 3);
    expect(result.judges).toEqual(Array(11).fill(3));
    expect(gap(result.work)).toBeLessThanOrEqual(1);
  });
  it("stops at the number of judges", () => {
    expect(share(["p"], ["a", "b"], [], 5).judges).toEqual([2]);
  });
  it("never takes away a scored project, whatever the numbers", () => {
    let state = 7;
    const upTo = (n: number) => (state = (state * 48271) % 2147483647) % n;
    for (let run = 0; run < 400; run += 1) {
      const p = ids("p", 1 + upTo(30));
      const j = ids("j", 1 + upTo(9));
      const { after } = share(p, j, [], 1 + upTo(5));
      const scored = after.filter(() => upTo(4) === 0);
      const byHand = { judgeId: "organizer", projectId: p[0] };
      const wanted = 1 + upTo(5);
      const result = share(p, j, [...after, byHand], wanted, scored);
      expect(result.after).toEqual(expect.arrayContaining([...scored, byHand]));
      result.judges.forEach((n, i) => {
        const kept = scored.filter((a) => a.projectId === p[i]).length + (i === 0 ? 1 : 0);
        expect(n, `run ${run}`).toBe(Math.max(kept, Math.min(wanted, j.length + (i === 0 ? 1 : 0))));
      });
      expect(new Set(result.after.map((a) => `${a.judgeId}/${a.projectId}`)).size).toBe(result.after.length);
    }
  });
});

it("sorts booths the way people walk", () => {
  const sorted = ["10", "B1", "2", undefined, "A2"]
    .map((boothNumber) => ({ boothNumber, name: "x" }))
    .sort(compareBooths)
    .map((p) => p.boothNumber);
  expect(sorted).toEqual(["2", "10", "A2", "B1", undefined]);
});

describe("links", () => {
  it.each([
    ["github.com/me/app", "https://github.com/me/app"],
    ["  https://x.co ", "https://x.co/"],
    ["localhost:3000", "https://localhost:3000/"],
    ["", ""],
    ["javascript:alert(1)", null],
    ["data:text/html,x", null],
    ["https://user:pw@x.co", null],
    ["not a link", null],
    ["hello", null],
  ])("%s becomes %s", (input, expected) => {
    expect(normalizeUrl(input)).toBe(expected);
  });
  it("finds the repository in a GitHub link", () => {
    expect(parseGitHubUrl("https://github.com/a/b.js.git")).toEqual({
      owner: "a",
      repo: "b.js",
    });
    expect(parseGitHubUrl("https://www.github.com/a/b/tree/main")).toEqual({
      owner: "a",
      repo: "b",
    });
    expect(parseGitHubUrl("https://gitlab.com/a/b")).toBeNull();
    expect(parseGitHubUrl("https://github.com/a")).toBeNull();
  });
  it("recognises addresses that are not on the internet", () => {
    for (const ip of [
      "127.0.0.1",
      "10.1.2.3",
      "169.254.169.254",
      "192.168.1.1",
      "172.20.0.1",
      "::1",
      "[::1]",
      "fd00::1",
      "::ffff:127.0.0.1",
      "0.0.0.0",
    ]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
    for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1111"]) {
      expect(isPrivateAddress(ip), ip).toBe(false);
    }
    expect(isLocalHostname("printer.local")).toBe(true);
    expect(isLocalHostname("example.com")).toBe(false);
  });
});

describe("what leaves the server", () => {
  const project = projectFixture("e", {
    joinCode: "SECRET-CODE",
    vetoed: true,
    vetoReason: "SECRET-REASON",
    aiFlagged: true,
    aiFlagNote: "SECRET-NOTE",
    memberNames: ["Typed In"],
  });
  const member = {
    id: "u",
    name: "Maya",
    email: "SECRET@x.co",
    role: "participant" as const,
    projectId: project.id,
  };
  it("shows visitors names, never emails, codes or moderation", () => {
    for (const view of [
      projectSummary(project, [member]),
      projectDetail(project, [member]),
    ]) {
      expect(view.team).toEqual(["Maya", "Typed In"]);
      expect(JSON.stringify(view)).not.toMatch(
        /SECRET|vetoed|aiFlagged|checks/,
      );
    }
  });
  it("shows teams their code but not moderation", () => {
    const view = JSON.stringify(editorProject(project));
    expect(view).toContain("SECRET-CODE");
    expect(view).not.toMatch(
      /SECRET-REASON|SECRET-NOTE|vetoed|aiFlagged|checks/,
    );
  });
  it("never publishes an event's codes", () => {
    const event = eventFixture();
    const themes = ["a", "b"].map((id) => ({ id, kind: "constraint" as const, nameFr: "SECRET", nameEn: "SECRET", textFr: "", textEn: "" }));
    for (const themesReleased of [false, true]) {
      const view = publicEvent({ ...event, themes, themesReleased });
      expect(view.themes).toBe(themesReleased ? "open" : "soon");
      expect(JSON.stringify(view)).not.toContain("SECRET");
    }
    expect(JSON.stringify(publicEvent(event))).not.toMatch(
      /HACK-|VOTE-|JUDGE-|ORG-/,
    );
  });
});

describe("requests", () => {
  it("cleans up text and refuses fields teams don't own", () => {
    const parsed = saveFieldsSchema.parse({
      changes: {
        name: "  Two   words ",
        tags: ["a", "a", " b "],
        websiteUrl: "x.co",
      },
      base: {},
    });
    expect(parsed.changes).toEqual({
      name: "Two words",
      tags: ["a", "b"],
      websiteUrl: "https://x.co/",
    });
    for (const changes of [
      { name: " " },
      { boothNumber: "1" },
      { vetoed: false },
      { websiteUrl: "javascript:x" },
    ]) {
      expect(saveFieldsSchema.safeParse({ changes, base: {} }).success).toBe(
        false,
      );
    }
  });
  it("checks organizer actions", () => {
    expect(
      adminSchema.safeParse({ action: "setPhase", phase: "voting" }).success,
    ).toBe(true);
    expect(
      adminSchema.safeParse({ action: "setPhase", phase: "party" }).success,
    ).toBe(false);
    expect(
      adminSchema.safeParse({ action: "setRubric", rubric: [] }).success,
    ).toBe(false);
  });
  it("slows down guessing", () => {
    for (let i = 0; i < 3; i += 1) limitAttempts("k", 3, 1000, 0);
    expect(() => limitAttempts("k", 3, 1000, 500)).toThrow("TOO_MANY_ATTEMPTS");
    expect(() => limitAttempts("k", 3, 1000, 1001)).not.toThrow();
  });
});

it("makes codes without look-alike characters", () => {
  for (let i = 0; i < 200; i += 1) {
    expect(makeTeamCode()).toMatch(/^TEAM-[2-9A-HJKMNP-Z]{5}$/);
    expect(makeOrganizerCode()).toMatch(/^ORG-[2-9A-HJKMNP-Z]{10}$/);
  }
  expect(slugify("BrébeufHx 10.0 !")).toBe("brebeufhx-10-0");
});

it("shows the live event, not next year's draft", () => {
  const live = eventFixture({
    id: "live",
    phase: "judging",
    createdAt: "2026-01-01",
  });
  const draft = eventFixture({
    id: "draft",
    phase: "draft",
    createdAt: "2026-12-01",
  });
  expect(primaryEvent([live, draft])?.id).toBe("live");
  expect(primaryEvent([])).toBeNull();
});

it("lists what a write-up still needs", () => {
  const { projects } = createSeedData();
  expect(missingItems(projects[0])).toEqual([]);
  expect(missingItems(projects[8])).toContain("description");
});

describe("organizer checklist", () => {
  const seed = createSeedData();
  const snapshot = { ...seed, event: seed.events[0], teams: seed.projects, draws: [], prizePick: null };
  it("counts what's done and what's missing", () => {
    expect(tally(snapshot)).toEqual({
      teams: 9,
      withoutProject: 0,
      withoutTheme: 9,
      projects: 9,
      presenters: 23,
      withoutTeam: 0,
      voters: 3,
      ballots: 2,
      judges: 3,
      scoresDone: 6,
      scoresExpected: 17,
      incomplete: 1,
      withoutBooth: 1,
      withoutJudge: 0,
      prizeMissing: true,
    });
  });
  it("warns only about what matters for the next phase", () => {
    const now = tally(snapshot);
    expect(warningsFor("voting", now).map((w) => w.id)).toEqual(["incomplete", "withoutBooth"]);
    expect(warningsFor("submission", now)).toEqual([{ id: "withoutTheme", count: 9 }]);
    expect(warningsFor("closed", now)).toEqual([
      { id: "missingScores", count: 11 },
      { id: "missingBallots", count: 1 },
      { id: "noPrize", count: 1 },
    ]);
  });
});

describe("the event the public sees", () => {
  const at = (id: string, phase: EventConfig["phase"], created: number, updated = created) =>
    ({ id, phase, createdAt: `2027-01-0${created}`, updatedAt: `2027-01-0${updated}` }) as EventConfig;
  const shown = (...events: EventConfig[]) => primaryEvent(events)?.id;

  it("is the one running, even if a newer one is being prepared", () => {
    expect(shown(at("real", "voting", 1), at("next", "draft", 2))).toBe("real");
  });
  it("isn't a practice run that has closed", () => {
    expect(shown(at("real", "draft", 1), at("practice", "closed", 2))).toBe("real");
    expect(shown(at("real", "closed", 1, 4), at("practice", "closed", 2, 3))).toBe("real");
  });
  it("is nothing when there is none", () => expect(shown()).toBeUndefined());
});

it("recognizes its own errors, even from another copy of the code", () => {
  const copy = Object.assign(new Error("TEAM_FULL"), { name: "AppError", code: "TEAM_FULL", status: 409 });
  expect(isAppError(copy)).toBe(true);
  expect(isAppError(new AppError("TEAM_FULL"))).toBe(true);
  expect(isAppError(Object.assign(new Error("reset"), { code: "ECONNRESET" }))).toBe(false);
});
