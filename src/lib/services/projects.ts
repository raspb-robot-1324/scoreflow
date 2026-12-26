import { randomUUID } from "crypto";
import { AppError } from "../errors";
import { canEditSubmissions } from "../phase-access";
import { getStore } from "../store";
import type { Project, ProjectChecks, User } from "../types";
import { checkRepository, checkTooling } from "../validators/github";
import { checkWebsite } from "../validators/website";

export const MAX_IMAGES = 6;

/** What a team may write themselves. Booths, vetoes and flags are not here. */
export type EditableFields = Pick<
  Project,
  | "name"
  | "tagline"
  | "description"
  | "inspiration"
  | "howWeBuilt"
  | "challenges"
  | "accomplishments"
  | "whatsNext"
  | "tags"
  | "builtWith"
  | "githubUrl"
  | "websiteUrl"
  | "videoUrl"
  | "memberNames"
>;

async function requireEditable(user: User, projectId: string): Promise<Project> {
  const store = await getStore();
  const project = await store.getProject(projectId);
  if (!project) throw new AppError("PROJECT_NOT_FOUND");
  if (user.role !== "admin" && user.projectId !== projectId) {
    throw new AppError("FORBIDDEN");
  }
  const event = await store.getEvent(project.eventId);
  if (!canEditSubmissions(event?.phase, user)) {
    throw new AppError("SUBMISSIONS_CLOSED");
  }
  return project;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Applies `change` to the latest version of the project, re-reading and retrying
 * when a teammate saved in between, so neither save is lost.
 */
async function changeProject(
  user: User,
  projectId: string,
  change: (project: Project) => Partial<Project>,
): Promise<Project> {
  const store = await getStore();
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const project = await requireEditable(user, projectId);
    const updated = await store.updateProject(projectId, change(project), {
      ifUpdatedAt: project.updatedAt,
    });
    if (updated) return updated;
  }
  throw new AppError("UNAVAILABLE");
}

/**
 * Saves only the fields that changed. `base` is what the editor started from: if
 * a teammate has since changed the same field to something else, nothing is
 * written and the caller gets both versions to choose from.
 */
export function saveFields(
  user: User,
  projectId: string,
  changes: Partial<EditableFields>,
  base: Partial<EditableFields>,
): Promise<Project> {
  const fields = Object.keys(changes) as (keyof EditableFields)[];
  return changeProject(user, projectId, (project) => {
    const conflicts = fields.filter(
      (field) =>
        field in base &&
        !same(project[field], base[field]) &&
        !same(project[field], changes[field]),
    );
    if (conflicts.length > 0) {
      throw new AppError("EDIT_CONFLICT", {
        current: Object.fromEntries(conflicts.map((f) => [f, project[f]])),
      });
    }
    return changes;
  });
}

const EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

/** Trusts the bytes, not the browser's label. */
function detectImageType(bytes: Uint8Array): keyof typeof EXTENSIONS | null {
  const starts = (...signature: number[]) =>
    signature.every((byte, index) => bytes[index] === byte);
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  const ascii = (from: number, to: number) =>
    String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function addImage(
  user: User,
  projectId: string,
  bytes: Uint8Array,
): Promise<Project> {
  const project = await requireEditable(user, projectId);
  if (project.imageUrls.length >= MAX_IMAGES) throw new AppError("IMAGE_LIMIT");
  const type = detectImageType(bytes);
  if (!type) throw new AppError("IMAGE_TYPE");

  const store = await getStore();
  const url = await store.uploadImage(
    `${projectId}/${randomUUID()}.${EXTENSIONS[type]}`,
    bytes,
    type,
  );
  return changeProject(user, projectId, (current) => {
    if (current.imageUrls.length >= MAX_IMAGES) throw new AppError("IMAGE_LIMIT");
    return { imageUrls: [...current.imageUrls, url] };
  });
}

export const removeImage = (user: User, projectId: string, url: string) =>
  changeProject(user, projectId, (current) => ({
    imageUrls: current.imageUrls.filter((image) => image !== url),
  }));

export const makeCover = (user: User, projectId: string, url: string) =>
  changeProject(user, projectId, (current) => ({
    imageUrls: current.imageUrls.includes(url)
      ? [url, ...current.imageUrls.filter((image) => image !== url)]
      : current.imageUrls,
  }));

/**
 * Checks a project's links. Runs after the save has been answered, so a slow
 * website can never hold up a team at the deadline.
 */
export async function refreshChecks(projectId: string): Promise<ProjectChecks | null> {
  const store = await getStore();
  const project = await store.getProject(projectId);
  if (!project) return null;

  const [github, website, tooling] = await Promise.all([
    checkRepository(project.githubUrl),
    checkWebsite(project.websiteUrl),
    checkTooling(project.githubUrl),
  ]);
  const ci =
    github.status === "fail"
      ? { ...tooling, status: "skipped" as const, code: "noUrl" as const }
      : tooling;

  // Skip the write if the links changed while we were checking the old ones.
  const latest = await store.getProject(projectId);
  if (
    latest?.githubUrl !== project.githubUrl ||
    latest?.websiteUrl !== project.websiteUrl
  ) {
    return latest?.checks ?? null;
  }
  const checks = { github, website, ci };
  await store.setChecks(projectId, checks);
  return checks;
}
