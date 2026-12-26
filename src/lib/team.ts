import type { Project, User } from "./types";

/**
 * Whoever created the project. If they left the team, the teammate who has had
 * an account the longest (the order of `members`), so there is always someone.
 */
export function ownerOf(project: Pick<Project, "ownerId">, members: User[]): User | undefined {
  return members.find((member) => member.id === project.ownerId) ?? members[0];
}
