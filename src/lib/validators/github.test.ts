import { describe, expect, it } from "vitest";
import { isGitHubUrl, parseGitHubUrl } from "./github";
import { isDevpostUrl } from "./devpost";
import { isLikelyLocalhost } from "./website";
import { validateSubmissionCompleteness } from "./submission";
import {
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

  it("validates Devpost software URLs", () => {
    expect(isDevpostUrl("https://devpost.com/software/my-cool-app")).toBe(true);
    expect(isDevpostUrl("https://example.com")).toBe(false);
  });

  it("detects localhost websites", () => {
    expect(isLikelyLocalhost("http://localhost:3000")).toBe(true);
    expect(isLikelyLocalhost("https://brebeufhackathon.com")).toBe(false);
  });
});

describe("on-platform submission", () => {
  it("passes a complete write-up", () => {
    const result = validateSubmissionCompleteness(bareProject());
    expect(result.status).toBe("pass");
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
    expect(result.message).toMatch(/missing/i);
  });
});

describe("scoring", () => {
  it("computes weighted judge scores", () => {
    const rubric = defaultRubric();
    const score = computeJudgeScore(
      {
        impact: 10,
        innovation: 10,
        technical: 10,
        design: 10,
        presentation: 10,
      },
      rubric,
    );
    expect(score).toBeCloseTo(100, 5);
  });

  it("counts peer points at 1 each", () => {
    const { votes, points } = peerPointsForProject(
      "project-1",
      [
        {
          voterId: "a",
          projectIds: ["project-1", "project-2", "project-3"],
          submittedAt: "",
        },
        {
          voterId: "b",
          projectIds: ["project-2", "project-1", "project-4"],
          submittedAt: "",
        },
      ],
      1,
    );
    expect(votes).toBe(2);
    expect(points).toBe(2);
  });

  it("rejects self-votes and wrong ballot size", () => {
    const db = {
      event: {
        id: "e",
        name: "t",
        slug: "t",
        phase: "voting",
        peerVoteLimit: 3,
        peerVotePoints: 1,
        rubric: [],
      },
      users: [
        {
          id: "voter",
          name: "V",
          email: "v@x.com",
          role: "participant",
          projectId: "project-1",
        },
      ],
      projects: [
        bareProject({ id: "project-1", memberIds: ["voter"] }),
        bareProject({ id: "project-2", memberIds: ["x"] }),
        bareProject({ id: "project-3", memberIds: ["y"] }),
        bareProject({ id: "project-4", memberIds: ["z"] }),
      ],
      peerBallots: [],
      assignments: [],
      judgeScores: [],
    } satisfies AppDatabase;

    expect(
      validatePeerBallot("voter", ["project-2", "project-3"], db),
    ).toMatch(/exactly 3/);

    expect(
      validatePeerBallot(
        "voter",
        ["project-1", "project-2", "project-3"],
        db,
      ),
    ).toMatch(/own project/);
  });
});
