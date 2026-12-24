import { describe, expect, it } from "vitest";
import { isGitHubUrl, parseGitHubUrl } from "./github";
import { isLikelyLocalhost } from "./website";
import { validateSubmissionCompleteness } from "./submission";
import {
  buildLeaderboard,
  buildPublicChoiceLeaderboard,
  computeJudgeScore,
  defaultRubric,
  emptyChecks,
  peerPointsForProject,
  validatePeerBallot,
} from "../scoring";
import type { AppDatabase, Project } from "../types";

function bareProject(overrides: Partial<Project> = {}): Project {
  return {
    id: "p",
    eventId: "event-1",
    name: "Demo",
    tagline: "Tagline",
    description: "A sufficiently long description for the about section.",
    inspiration: "Why we built it",
    howWeBuilt: "With care",
    challenges: "Time",
    accomplishments: "Ship",
    whatsNext: "Iterate",
    tags: ["demo"],
    builtWith: ["TypeScript"],
    githubUrl: "https://github.com/hackclub/podium",
    imageUrls: [],
    memberNames: [],
    memberIds: ["u1"],
    joinCode: "X",
    checks: emptyChecks(),
    vetoed: false,
    aiFlagged: false,
    createdAt: "",
    updatedAt: "",
    ...overrides,
  };
}

describe("URL validators", () => {
  it("parses GitHub URLs", () => {
    expect(isGitHubUrl("https://github.com/hackclub/podium")).toBe(true);
    expect(parseGitHubUrl("github.com/hackclub/podium.git")).toEqual({
      owner: "hackclub",
      repo: "podium",
    });
    expect(isGitHubUrl("https://gitlab.com/x/y")).toBe(false);
  });

  it("detects localhost websites", () => {
    expect(isLikelyLocalhost("http://localhost:3000")).toBe(true);
    expect(isLikelyLocalhost("https://brebeufhackathon.com")).toBe(false);
  });
});

describe("on-platform submission", () => {
  it("passes a complete write-up", () => {
    expect(validateSubmissionCompleteness(bareProject()).status).toBe("pass");
  });

  it("fails when story fields are missing", () => {
    const result = validateSubmissionCompleteness(
      bareProject({
        description: "short",
        inspiration: "",
        howWeBuilt: "",
        tags: [],
        builtWith: [],
      }),
    );
    expect(result.status).toBe("fail");
  });
});

describe("scoring", () => {
  it("computes weighted judge scores", () => {
    expect(
      computeJudgeScore(
        {
          impact: 10,
          innovation: 10,
          technical: 10,
          design: 10,
          presentation: 10,
        },
        defaultRubric(),
      ),
    ).toBeCloseTo(100, 5);
  });

  it("counts peer points at 1 each", () => {
    const { votes, points } = peerPointsForProject(
      "project-1",
      [
        {
          voterId: "a",
          eventId: "event-1",
          projectIds: ["project-1", "project-2", "project-3"],
          submittedAt: "",
        },
        {
          voterId: "b",
          eventId: "event-1",
          projectIds: ["project-2", "project-1", "project-4"],
          submittedAt: "",
        },
      ],
      1,
    );
    expect(votes).toBe(2);
    expect(points).toBe(2);
  });

  it("only allows the voting track to cast ballots", () => {
    const db = {
      events: [
        {
          id: "event-1",
          name: "t",
          slug: "t",
          description: "",
          phase: "voting",
          participantJoinCode: "HACK",
          voterJoinCode: "VOTE",
          judgeInviteCode: "JUDGE",
          organizerJoinCode: "ORG",
          peerVoteLimit: 3,
          peerVotePoints: 1,
          rubric: [],
          ownerId: "admin",
          createdAt: "",
          updatedAt: "",
        },
      ],
      users: [
        {
          id: "presenter",
          name: "P",
          email: "p@x.com",
          role: "participant",
          eventId: "event-1",
          projectId: "project-1",
        },
        {
          id: "voter",
          name: "V",
          email: "v@x.com",
          role: "voter",
          eventId: "event-1",
        },
      ],
      projects: [
        bareProject({ id: "project-1", memberIds: ["presenter"] }),
        bareProject({ id: "project-2", memberIds: ["x"] }),
        bareProject({ id: "project-3", memberIds: ["y"] }),
        bareProject({ id: "project-4", memberIds: ["z"] }),
      ],
      peerBallots: [],
      assignments: [],
      judgeScores: [],
    } satisfies AppDatabase;

    expect(
      validatePeerBallot(
        "presenter",
        ["project-2", "project-3", "project-4"],
        db,
      ),
    ).toMatch(/voting track/i);

    expect(
      validatePeerBallot("voter", ["project-1", "project-2", "project-3"], db),
    ).toBeNull();
  });

  it("keeps judges' leaderboard and Public's Choice separate", () => {
    const db = {
      events: [
        {
          id: "event-1",
          name: "t",
          slug: "t",
          description: "",
          phase: "judging",
          participantJoinCode: "HACK",
          voterJoinCode: "VOTE",
          judgeInviteCode: "JUDGE",
          organizerJoinCode: "ORG",
          peerVoteLimit: 3,
          peerVotePoints: 1,
          rubric: defaultRubric(),
          ownerId: "admin",
          createdAt: "",
          updatedAt: "",
        },
      ],
      users: [],
      projects: [
        bareProject({ id: "judge-fav", name: "Judge Fav" }),
        bareProject({ id: "public-fav", name: "Public Fav" }),
      ],
      peerBallots: [
        {
          voterId: "v1",
          eventId: "event-1",
          projectIds: ["public-fav"],
          submittedAt: "",
        },
        {
          voterId: "v2",
          eventId: "event-1",
          projectIds: ["public-fav"],
          submittedAt: "",
        },
        {
          voterId: "v3",
          eventId: "event-1",
          projectIds: ["public-fav"],
          submittedAt: "",
        },
      ],
      assignments: [],
      judgeScores: [
        {
          judgeId: "j1",
          projectId: "judge-fav",
          scores: {
            impact: 9,
            innovation: 9,
            technical: 9,
            design: 9,
            presentation: 9,
          },
          submittedAt: "",
        },
        {
          judgeId: "j1",
          projectId: "public-fav",
          scores: {
            impact: 8.9,
            innovation: 8.9,
            technical: 8.9,
            design: 8.9,
            presentation: 8.9,
          },
          submittedAt: "",
        },
      ],
    } satisfies AppDatabase;

    const judgesBoard = buildLeaderboard(db, "event-1");
    expect(judgesBoard[0].project.id).toBe("judge-fav");
    expect(judgesBoard[0].totalScore).toBeCloseTo(90, 5);
    expect(judgesBoard[1].project.id).toBe("public-fav");
    // Peer votes must NOT be added to the judge score
    expect(judgesBoard[1].totalScore).toBeCloseTo(89, 5);

    const publicBoard = buildPublicChoiceLeaderboard(db, "event-1");
    expect(publicBoard[0].project.id).toBe("public-fav");
    expect(publicBoard[0].peerPoints).toBe(3);
    expect(publicBoard[1].project.id).toBe("judge-fav");
    expect(publicBoard[1].peerPoints).toBe(0);
  });
});
