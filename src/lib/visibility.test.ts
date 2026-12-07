import { describe, expect, it } from "vitest";
import { canSeeModeration, canViewLeaderboard } from "./visibility";

describe("canViewLeaderboard", () => {
  it("hides rankings from presenters and peer voters", () => {
    expect(canViewLeaderboard({ role: "participant" })).toBe(false);
    expect(canViewLeaderboard({ role: "voter" })).toBe(false);
  });

  it("allows organizers, judges, guests, and unassigned accounts", () => {
    expect(canViewLeaderboard({ role: "admin" })).toBe(true);
    expect(canViewLeaderboard({ role: "judge" })).toBe(true);
    expect(canViewLeaderboard({ role: "unassigned" })).toBe(true);
    expect(canViewLeaderboard(null)).toBe(true);
    expect(canViewLeaderboard(undefined)).toBe(true);
  });
});

describe("canSeeModeration", () => {
  it("is staff-only", () => {
    expect(canSeeModeration({ role: "admin" })).toBe(true);
    expect(canSeeModeration({ role: "judge" })).toBe(true);
    expect(canSeeModeration({ role: "participant" })).toBe(false);
    expect(canSeeModeration({ role: "voter" })).toBe(false);
  });
});
