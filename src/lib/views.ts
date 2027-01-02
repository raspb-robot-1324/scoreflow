import { missingItems, type CompletenessItem } from "./completeness";
import type { Project, ProjectChecks, User } from "./types";

/**
 * What each audience receives. Pages and routes send these shapes, never a raw
 * Project: that is how team codes, disqualifications, flags and link checks
 * stay out of the page source.
 */

export type ProjectSummary = Pick<
  Project,
  "id" | "name" | "tagline" | "tags" | "builtWith" | "boothNumber"
> & { cover?: string; team: string[] };

type StoryFields =
  | "description"
  | "inspiration"
  | "howWeBuilt"
  | "challenges"
  | "accomplishments"
  | "whatsNext";

export type ProjectDetail = Pick<
  Project,
  | "id"
  | "eventId"
  | "name"
  | "tagline"
  | "tags"
  | "builtWith"
  | "boothNumber"
  | "githubUrl"
  | "websiteUrl"
  | "videoUrl"
  | "imageUrls"
  | StoryFields
> & { team: string[] };

export type EditorProject = Omit<
  Project,
  "checks" | "vetoed" | "vetoReason" | "aiFlagged" | "aiFlagNote" | "eventId" | "ownerId" | "teamName" | "started"
>;

/** Judges and organizers only. */
export interface Moderation {
  checks: ProjectChecks;
  vetoed: boolean;
  vetoReason?: string;
  aiFlagged: boolean;
  aiFlagNote?: string;
  missing: CompletenessItem[];
}

/** Account holders first, then teammates typed in by hand. */
export function teamNames(project: Project, members: User[]): string[] {
  const names = members
    .filter((member) => member.projectId === project.id)
    .map((member) => member.name);
  return [...new Set([...names, ...project.memberNames])];
}

export function projectSummary(project: Project, members: User[]): ProjectSummary {
  return {
    id: project.id,
    name: project.name,
    tagline: project.tagline,
    tags: project.tags,
    builtWith: project.builtWith,
    boothNumber: project.boothNumber,
    cover: project.imageUrls[0],
    team: teamNames(project, members),
  };
}

export function projectDetail(project: Project, members: User[]): ProjectDetail {
  return {
    id: project.id,
    eventId: project.eventId,
    name: project.name,
    tagline: project.tagline,
    tags: project.tags,
    builtWith: project.builtWith,
    boothNumber: project.boothNumber,
    githubUrl: project.githubUrl,
    websiteUrl: project.websiteUrl,
    videoUrl: project.videoUrl,
    imageUrls: project.imageUrls,
    description: project.description,
    inspiration: project.inspiration,
    howWeBuilt: project.howWeBuilt,
    challenges: project.challenges,
    accomplishments: project.accomplishments,
    whatsNext: project.whatsNext,
    team: teamNames(project, members),
  };
}

export function editorProject(project: Project): EditorProject {
  return {
    id: project.id,
    name: project.name,
    tagline: project.tagline,
    description: project.description,
    inspiration: project.inspiration,
    howWeBuilt: project.howWeBuilt,
    challenges: project.challenges,
    accomplishments: project.accomplishments,
    whatsNext: project.whatsNext,
    tags: project.tags,
    builtWith: project.builtWith,
    githubUrl: project.githubUrl,
    websiteUrl: project.websiteUrl,
    videoUrl: project.videoUrl,
    imageUrls: project.imageUrls,
    boothNumber: project.boothNumber,
    memberNames: project.memberNames,
    joinCode: project.joinCode,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

export function moderation(project: Project): Moderation {
  return {
    checks: project.checks,
    vetoed: project.vetoed,
    vetoReason: project.vetoReason,
    aiFlagged: project.aiFlagged,
    aiFlagNote: project.aiFlagNote,
    missing: missingItems(project),
  };
}
