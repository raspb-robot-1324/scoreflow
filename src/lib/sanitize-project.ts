import type { Project, Role, SessionUser } from "./types";
import { canSeeModeration } from "./visibility";
import { emptyChecks } from "./scoring";

/** Strip moderation / check details presenters (and public) should not see. */
export function sanitizeProjectForViewer(
  project: Project,
  user: SessionUser | { role: Role } | null | undefined,
): Project {
  if (canSeeModeration(user)) return project;
  return {
    ...project,
    vetoed: false,
    vetoReason: undefined,
    aiFlagged: false,
    aiFlagNote: undefined,
    checks: emptyChecks(),
  };
}

export function sanitizeProjectsForViewer(
  projects: Project[],
  user: SessionUser | { role: Role } | null | undefined,
): Project[] {
  return projects.map((p) => sanitizeProjectForViewer(p, user));
}
