import { emptyChecks } from "./scoring";
import type { Project, User } from "./types";

export const teamNameOf = (team: Pick<Project, "teamName" | "name">) => team.teamName || team.name;

/** What a team starts from, and goes back to when it deletes its project. */
export const blankProject = (now: string) => ({
  name: "",
  tagline: "",
  description: "",
  inspiration: "",
  howWeBuilt: "",
  challenges: "",
  accomplishments: "",
  whatsNext: "",
  tags: [],
  builtWith: [],
  githubUrl: "",
  websiteUrl: "",
  videoUrl: "",
  imageUrls: [],
  boothNumber: "",
  memberNames: [],
  checks: emptyChecks(),
  vetoed: false,
  vetoReason: "",
  aiFlagged: false,
  aiFlagNote: "",
  started: false,
  updatedAt: now,
});

/**
 * Whoever created the team. If they left the team, the teammate who has had
 * an account the longest (the order of `members`), so there is always someone.
 */
export function ownerOf(project: Pick<Project, "ownerId">, members: User[]): User | undefined {
  return members.find((member) => member.id === project.ownerId) ?? members[0];
}
