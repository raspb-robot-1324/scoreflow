import { randomUUID } from "crypto";
import {
  makeTeamCode,
  normalizeCode,
  resolveJoinCode,
  type JoinableRole,
} from "../codes";
import { getOrganizerBootstrapEmail } from "../env";
import { AppError } from "../errors";
import { publicEvent, primaryEvent } from "../events";
import { canEditSubmissions } from "../phase-access";
import { emptyChecks } from "../scoring";
import { getStore } from "../store";
import type { EventConfig, Project, PublicEvent, User } from "../types";

/** "Solo or up to four", as promised on the website. */
export const MAX_TEAM_SIZE = 4;

export async function previewCode(
  code: string,
): Promise<{ role: JoinableRole; event: PublicEvent }> {
  const events = await (await getStore()).listEvents();
  const match = resolveJoinCode(events, code);
  if (!match) throw new AppError("CODE_INVALID");
  return { role: match.role, event: publicEvent(match.event) };
}

/** Creates the account and, when a code is given, puts it in the right track. */
export async function register(input: {
  name: string;
  email: string;
  password: string;
  code?: string;
}): Promise<User> {
  const store = await getStore();
  const events = await store.listEvents();
  const match = input.code ? resolveJoinCode(events, input.code) : null;
  if (input.code && !match) throw new AppError("CODE_INVALID");

  const isOrganizer = input.email === getOrganizerBootstrapEmail();
  return store.createAccount({
    name: input.name,
    email: input.email,
    password: input.password,
    role: isOrganizer ? "admin" : (match?.role ?? "unassigned"),
    eventId: match?.event.id ?? (isOrganizer ? primaryEvent(events)?.id : undefined),
  });
}

/** Uses a code on an existing account. Repeating it is harmless. */
export async function joinTrack(user: User, code: string): Promise<User> {
  const store = await getStore();
  const match = resolveJoinCode(await store.listEvents(), code);
  if (!match) throw new AppError("CODE_INVALID");

  const sameEvent = user.eventId === match.event.id;
  if (user.role === match.role && sameEvent) return user;

  // Organizers stay organizers; a code only moves them between events.
  const role = user.role === "admin" ? "admin" : match.role;
  if (user.role !== "admin" && user.role !== "unassigned" && role !== "admin") {
    throw new AppError("ALREADY_IN_TRACK", { role: user.role });
  }
  const updated = await store.updateUser(user.id, {
    role,
    eventId: match.event.id,
    ...(role === "participant" ? {} : { projectId: null }),
  });
  if (!updated) throw new AppError("USER_NOT_FOUND");
  return updated;
}

async function requireOpenEvent(user: User): Promise<EventConfig> {
  if (user.role !== "participant") throw new AppError("PRESENTERS_ONLY");
  if (!user.eventId) throw new AppError("JOIN_EVENT_FIRST");
  const event = await (await getStore()).getEvent(user.eventId);
  if (!event) throw new AppError("EVENT_NOT_FOUND");
  if (!canEditSubmissions(event.phase, user)) {
    throw new AppError("SUBMISSIONS_CLOSED");
  }
  return event;
}

export async function createTeam(user: User, name: string): Promise<Project> {
  const event = await requireOpenEvent(user);
  if (user.projectId) throw new AppError("ALREADY_ON_TEAM");

  const store = await getStore();
  const now = new Date().toISOString();
  const project: Project = {
    id: `project-${randomUUID().slice(0, 13)}`,
    eventId: event.id,
    name,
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
    memberNames: [],
    joinCode: makeTeamCode(),
    checks: emptyChecks(),
    vetoed: false,
    aiFlagged: false,
    createdAt: now,
    updatedAt: now,
  };
  await store.insertProject(project);

  // A double tap creates two projects but only one can claim the person.
  const claimed = await store
    .claimTeam(user.id, project.id)
    .catch(async (error) => {
      await store.deleteProject(project.id);
      throw error;
    });
  if (!claimed) {
    await store.deleteProject(project.id);
    throw new AppError("ALREADY_ON_TEAM");
  }
  return project;
}

/** Accepts "team-7k2m9", "TEAM 7K2M9" and codes from before the dash. */
function teamCodeVariants(raw: string): string[] {
  const code = normalizeCode(raw);
  const rest = code.replace(/^TEAM-?/, "");
  return [...new Set([code, `TEAM-${rest}`, `TEAM${rest}`])].filter(Boolean);
}

export async function joinTeam(user: User, rawCode: string): Promise<Project> {
  const event = await requireOpenEvent(user);
  const store = await getStore();

  let project: Project | null = null;
  for (const code of teamCodeVariants(rawCode)) {
    project ??= await store.findProjectByJoinCode(event.id, code);
  }
  if (!project) throw new AppError("TEAM_CODE_INVALID");
  if (user.projectId === project.id) return project;
  if (user.projectId) throw new AppError("ALREADY_ON_TEAM");

  const before = await store.listMembers([project.id]);
  if (before.length >= MAX_TEAM_SIZE) throw new AppError("TEAM_FULL");
  if (!(await store.claimTeam(user.id, project.id))) {
    throw new AppError("ALREADY_ON_TEAM");
  }
  // Two people can take the last seat at once: whoever overfills it steps back.
  const after = await store.listMembers([project.id]);
  if (after.length > MAX_TEAM_SIZE) {
    await store.releaseTeam(user.id, project.id);
    throw new AppError("TEAM_FULL");
  }
  return project;
}

/** The last person to leave takes the project with them. */
export async function leaveTeam(user: User): Promise<{ deleted: boolean }> {
  await requireOpenEvent(user);
  if (!user.projectId) throw new AppError("NOT_ON_TEAM");
  const store = await getStore();
  await store.releaseTeam(user.id, user.projectId);
  const remaining = await store.listMembers([user.projectId]);
  if (remaining.length > 0) return { deleted: false };
  await store.deleteProject(user.projectId);
  return { deleted: true };
}
