import { describe, expect, it } from "vitest";
import { isGitHubUrl, parseGitHubUrl } from "./github";
import { isDevpostUrl } from "./devpost";
import { isLikelyLocalhost } from "./website";
import {
  computeJudgeScore,
  defaultRubric,
  peerPointsForProject,
  validatePeerBallot,
} from "../scoring";
import type { AppDatabase } from "../types";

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
        {
          id: "project-1",
          name: "Mine",
          tagline: "",
          description: "",
          githubUrl: "",
          devpostUrl: "",
          memberIds: ["voter"],
          joinCode: "X",
          checks: {
            github: { status: "pending", message: "" },
            devpost: { status: "pending", message: "" },
            website: { status: "pending", message: "" },
            ci: { status: "pending", message: "" },
          },
          vetoed: false,
          aiFlagged: false,
          createdAt: "",
          updatedAt: "",
        },
        {
          id: "project-2",
          name: "Other",
          tagline: "",
          description: "",
          githubUrl: "",
          devpostUrl: "",
          memberIds: ["x"],
          joinCode: "Y",
          checks: {
            github: { status: "pending", message: "" },
            devpost: { status: "pending", message: "" },
            website: { status: "pending", message: "" },
            ci: { status: "pending", message: "" },
          },
          vetoed: false,
          aiFlagged: false,
          createdAt: "",
          updatedAt: "",
        },
        {
          id: "project-3",
          name: "Other 2",
          tagline: "",
          description: "",
          githubUrl: "",
          devpostUrl: "",
          memberIds: ["y"],
          joinCode: "Z",
          checks: {
            github: { status: "pending", message: "" },
            devpost: { status: "pending", message: "" },
            website: { status: "pending", message: "" },
            ci: { status: "pending", message: "" },
          },
          vetoed: false,
          aiFlagged: false,
          createdAt: "",
          updatedAt: "",
        },
        {
          id: "project-4",
          name: "Other 3",
          tagline: "",
          description: "",
          githubUrl: "",
          devpostUrl: "",
          memberIds: ["z"],
          joinCode: "W",
          checks: {
            github: { status: "pending", message: "" },
            devpost: { status: "pending", message: "" },
            website: { status: "pending", message: "" },
            ci: { status: "pending", message: "" },
          },
          vetoed: false,
          aiFlagged: false,
          createdAt: "",
          updatedAt: "",
        },
      ],
      peerBallots: [],
      assignments: [],
      judgeScores: [],
    } satisfies AppDatabase;

    expect(
      validatePeerBallot(
        "voter",
        ["project-2", "project-3"],
        db,
      ),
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
