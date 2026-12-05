import type { Role, SessionUser } from "./types";

/** Organizers and judges see ship checks, vetoes, and AI flags. */
export function canSeeModeration(
  user: SessionUser | { role: Role } | null | undefined,
): boolean {
  return user?.role === "admin" || user?.role === "judge";
}
