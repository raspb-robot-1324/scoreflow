import { describe, expect, it } from "vitest";
import {
  canAccessEvent,
  canCastVotes,
  canMutateSubmission,
  canScoreProjects,
} from "./phase-access";

describe("phase access", () => {
  it("draft is admin + judge only", () => {
    expect(canAccessEvent("draft", { role: "admin" })).toBe(true);
    expect(canAccessEvent("draft", { role: "judge" })).toBe(true);
    expect(canAccessEvent("draft", { role: "participant" })).toBe(false);
    expect(canAccessEvent("draft", { role: "voter" })).toBe(false);
  });

  it("closed is admin only", () => {
    expect(canAccessEvent("closed", { role: "admin" })).toBe(true);
    expect(canAccessEvent("closed", { role: "judge" })).toBe(false);
    expect(canAccessEvent("closed", { role: "participant" })).toBe(false);
    expect(canAccessEvent("closed", { role: "voter" })).toBe(false);
  });

  it("locks presenter mutations outside submission", () => {
    expect(canMutateSubmission("submission", { role: "participant" })).toBe(
      true,
    );
    expect(canMutateSubmission("voting", { role: "participant" })).toBe(false);
    expect(canMutateSubmission("judging", { role: "participant" })).toBe(false);
    expect(canMutateSubmission("voting", { role: "admin" })).toBe(true);
  });

  it("allows peer votes only in voting", () => {
    expect(canCastVotes("voting", { role: "voter" })).toBe(true);
    expect(canCastVotes("judging", { role: "voter" })).toBe(false);
    expect(canCastVotes("submission", { role: "voter" })).toBe(false);
  });

  it("allows judging in voting and judging phases", () => {
    expect(canScoreProjects("voting", { role: "judge" })).toBe(true);
    expect(canScoreProjects("judging", { role: "judge" })).toBe(true);
    expect(canScoreProjects("closed", { role: "judge" })).toBe(false);
    expect(canScoreProjects("draft", { role: "admin" })).toBe(false);
  });
});
