import type { Role, SessionUser } from "./types";

/** Organizers and judges see ship checks, vetoes, and AI flags. */
export function canSeeModeration(
  user: SessionUser | { role: Role } | null | undefined,
): boolean {
  return user?.role === "admin" || user?.role === "judge";
}

/** Presenters and peer voters cannot view rankings. */
export function canViewLeaderboard(
  user: SessionUser | { role: Role } | null | undefined,
): boolean {
  const role = user?.role;
  return role !== "participant" && role !== "voter";
}
