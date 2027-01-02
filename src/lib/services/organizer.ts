import { randomUUID } from "crypto";
import { compareBooths, shareProjects } from "../assign";
import {
  makeOrganizerCode,
  makeTemporaryPassword,
  makeTrackCode,
  slugify,
} from "../codes";
import { getMainAdminEmail } from "../env";
import { AppError } from "../errors";
import { defaultRubric } from "../scoring";
import { getStore } from "../store";
import { hasPaths, MIN_CONSTRAINTS } from "../themes";
import type {
  EventConfig,
  EventPhase,
  Project,
  Role,
  RubricCriterion,
  Theme,
  User,
} from "../types";

async function requireEvent(eventId: string): Promise<EventConfig> {
  const event = await (await getStore()).getEvent(eventId);
  if (!event) throw new AppError("EVENT_NOT_FOUND");
  return event;
}

async function requireProject(projectId: string): Promise<Project> {
  const project = await (await getStore()).getProject(projectId);
  if (!project) throw new AppError("PROJECT_NOT_FOUND");
  return project;
}

const freshCodes = () => ({
  participantJoinCode: makeTrackCode("HACK"),
  voterJoinCode: makeTrackCode("VOTE"),
  judgeInviteCode: makeTrackCode("JUDGE"),
  entrepreneurJoinCode: makeTrackCode("ENTRE"),
  organizerJoinCode: makeOrganizerCode(),
});

/** Two events can share a name (a practice run, say) but not a slug. */
async function freeSlug(name: string, ownId?: string): Promise<string> {
  const events = await (await getStore()).listEvents();
  const taken = new Set(events.filter((e) => e.id !== ownId).map((e) => e.slug));
  const base = slugify(name);
  let slug = base;
  for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`;
  return slug;
}

export async function createEvent(
  organizer: User,
  input: { name: string },
): Promise<EventConfig> {
  const store = await getStore();
  const now = new Date().toISOString();
  const event: EventConfig = {
    id: `event-${randomUUID().slice(0, 13)}`,
    name: input.name,
    slug: await freeSlug(input.name),
    description: "",
    phase: "draft",
    ...freshCodes(),
    peerVoteLimit: 3,
    peerVotePoints: 1,
    rubric: defaultRubric(),
    themes: [],
    themesReleased: false,
    ownerId: organizer.id,
    createdAt: now,
    updatedAt: now,
  };
  await store.insertEvent(event);
  await store.updateUser(organizer.id, { eventId: event.id });
  return event;
}

export async function switchEvent(organizer: User, eventId: string) {
  await requireEvent(eventId);
  await (await getStore()).updateUser(organizer.id, { eventId });
}

export async function updateEventDetails(
  eventId: string,
  input: { name: string; peerVoteLimit: number },
) {
  await requireEvent(eventId);
  await (await getStore()).updateEvent(eventId, {
    name: input.name,
    slug: await freeSlug(input.name, eventId),
    peerVoteLimit: input.peerVoteLimit,
  });
}

export async function regenerateCodes(eventId: string) {
  await requireEvent(eventId);
  await (await getStore()).updateEvent(eventId, freshCodes());
}

/** Moving to a new phase clears the old countdown unless a new one is given. */
export async function setPhase(
  eventId: string,
  phase: EventPhase,
  endsAt?: string | null,
) {
  const store = await getStore();
  const event = await requireEvent(eventId);
  const patch: { phase: EventPhase; phaseEndsAt?: string } = { phase };
  if (endsAt) patch.phaseEndsAt = endsAt;
  else if (event.phaseEndsAt) patch.phaseEndsAt = "";
  await store.updateEvent(eventId, patch);
}

export async function setTimer(eventId: string, endsAt: string | null) {
  await requireEvent(eventId);
  await (await getStore()).updateEvent(eventId, { phaseEndsAt: endsAt ?? "" });
}

/**
 * Adding or removing criteria after judges have started leaves some scores
 * measured on a different scale, so that needs an explicit go-ahead.
 */
export async function setRubric(
  eventId: string,
  rubric: RubricCriterion[],
  options: { evenWithScores?: boolean } = {},
) {
  const store = await getStore();
  const snapshot = await store.getSnapshot(eventId);
  if (!snapshot) throw new AppError("EVENT_NOT_FOUND");
  const next = rubric.map((criterion) => ({
    ...criterion,
    id: criterion.id || `crit-${randomUUID().slice(0, 8)}`,
  }));

  const scale = (list: RubricCriterion[]) =>
    list.map((c) => `${c.id}:${c.maxScore}:${c.weight}`).sort().join("|");
  const changesResults = scale(snapshot.event.rubric) !== scale(next);
  if (changesResults && snapshot.judgeScores.length > 0 && !options.evenWithScores) {
    throw new AppError("RUBRIC_HAS_SCORES", {
      count: snapshot.judgeScores.length,
    });
  }
  await store.updateEvent(eventId, { rubric: next });
}

async function requireJudge(judgeId: string): Promise<User> {
  const judge = await (await getStore()).getUser(judgeId);
  if (!judge) throw new AppError("USER_NOT_FOUND");
  if (judge.role !== "judge" && judge.role !== "admin") {
    throw new AppError("INVALID_INPUT", { field: "judgeId" });
  }
  return judge;
}

export async function assignJudge(judgeId: string, projectId: string) {
  await Promise.all([requireJudge(judgeId), requireProject(projectId)]);
  await (await getStore()).addAssignments([{ judgeId, projectId }]);
}

export async function unassignJudge(judgeId: string, projectId: string) {
  await (await getStore()).removeAssignments([{ judgeId, projectId }]);
}

/**
 * Gives every project `perProject` judges and splits the work evenly. Judges
 * keep what they have already scored, and organizers keep the projects they
 * were given by hand.
 */
export async function shareOutProjects(eventId: string, perProject: number) {
  const store = await getStore();
  const snapshot = await store.getSnapshot(eventId);
  if (!snapshot) throw new AppError("EVENT_NOT_FOUND");
  const { users, projects, assignments, judgeScores } = snapshot;
  const judges = users.filter((u) => u.role === "judge" && u.eventId === eventId);
  if (judges.length === 0) throw new AppError("NO_JUDGES");

  const judgeIds = judges.map((j) => j.id);
  const organizers = new Set(users.filter((u) => u.role === "admin").map((u) => u.id));
  const isComing = (id: string) => judgeIds.includes(id) || organizers.has(id);
  const current = assignments.filter((a) => isComing(a.judgeId));
  // People who aren't judges any more: nobody should wait for their scores.
  const gone = assignments.filter((a) => !isComing(a.judgeId));
  const inTheRunning = projects.filter((p) => !p.vetoed).sort(compareBooths);
  const { add, remove } = shareProjects({
    projectIds: inTheRunning.map((p) => p.id),
    judgeIds,
    current,
    fixed: judgeScores,
    perProject,
  });
  // In this order, no project is without judges in between.
  await store.addAssignments(add);
  await store.removeAssignments([...remove, ...gone]);

  const target = Math.min(perProject, judges.length);
  const count = (id: string, list: { projectId: string }[]) =>
    list.filter((a) => a.projectId === id).length;
  return {
    perProject: target,
    /** Projects that keep more judges than that. */
    above: inTheRunning.filter(
      ({ id }) => count(id, current) + count(id, add) - count(id, remove) > target,
    ).length,
  };
}

export async function setBooth(projectId: string, booth: string) {
  const project = await requireProject(projectId);
  const store = await getStore();
  const wanted = booth.trim();
  if (wanted) {
    const clash = (await store.listProjects(project.eventId)).find(
      (other) =>
        other.id !== projectId &&
        other.boothNumber?.toLowerCase() === wanted.toLowerCase(),
    );
    if (clash) throw new AppError("BOOTH_TAKEN", { booth: wanted, name: clash.name });
  }
  await store.updateProject(projectId, { boothNumber: wanted });
}

/** Gives every project without a booth the next free number. */
export async function numberBooths(eventId: string) {
  const store = await getStore();
  const projects = await store.listProjects(eventId);
  const taken = new Set(projects.map((p) => p.boothNumber?.toLowerCase()));
  let next = 1;
  let assigned = 0;
  for (const project of projects) {
    if (project.boothNumber) continue;
    while (taken.has(String(next))) next += 1;
    taken.add(String(next));
    await store.updateProject(project.id, { boothNumber: String(next) });
    assigned += 1;
  }
  return { assigned };
}

export async function setVeto(projectId: string, vetoed: boolean, reason = "") {
  await requireProject(projectId);
  await (await getStore()).updateProject(projectId, {
    vetoed,
    vetoReason: vetoed ? reason.trim() : "",
  });
}

export async function setAiFlag(projectId: string, flagged: boolean, note = "") {
  await requireProject(projectId);
  await (await getStore()).updateProject(projectId, {
    aiFlagged: flagged,
    aiFlagNote: flagged ? note.trim() : "",
  });
}

/** The team stays and can start another project, unless nobody is on it. */
export async function deleteProject(projectId: string) {
  await requireProject(projectId);
  const store = await getStore();
  const members = await store.listMembers([projectId]);
  if (members.length > 0) await store.clearProject(projectId);
  else await store.deleteTeam(projectId);
}

/** With its project, if it has one. Its members can join another team. */
export async function deleteTeam(teamId: string) {
  await (await getStore()).deleteTeam(teamId);
}

const sameThemes = (a: Theme[], b: Theme[]) => {
  const key = (list: Theme[]) =>
    JSON.stringify(list.map((t) => [t.id, t.kind, t.nameFr, t.nameEn, t.textFr, t.textEn]));
  return key(a) === key(b);
};

/**
 * Themes and constraints can change at any time. Teams that have one follow its
 * new wording; teams that had one that is gone choose again, from scratch.
 * `before` is the list the organizer was editing, so that two of them can't undo
 * each other's changes without knowing.
 */
export async function setThemes(eventId: string, before: Theme[], themes: Theme[]) {
  const event = await requireEvent(eventId);
  if (!sameThemes(before, event.themes)) throw new AppError("THEMES_CHANGED");
  const next = themes.map((theme) => ({
    ...theme,
    id: theme.id || `theme-${randomUUID().slice(0, 8)}`,
  }));
  if (event.themesReleased && !hasPaths({ themes: next })) {
    throw new AppError("THEMES_TOO_FEW", { min: MIN_CONSTRAINTS });
  }
  const store = await getStore();
  await store.updateEvent(eventId, { themes: next });
  // After the list, never before: from here on nobody can take a removed one.
  const kept = new Set(next.map((theme) => `${theme.kind}/${theme.id}`));
  const gone = event.themes.filter((theme) => !kept.has(`${theme.kind}/${theme.id}`));
  await store.resetDraws(eventId, gone.map((theme) => theme.id));
}

/** The button: every team can choose and draw. Taking it back pauses that. */
export async function releaseThemes(eventId: string, released: boolean) {
  const event = await requireEvent(eventId);
  if (released && !hasPaths(event)) {
    throw new AppError("THEMES_TOO_FEW", { min: MIN_CONSTRAINTS });
  }
  await (await getStore()).updateEvent(eventId, { themesReleased: released });
}

export async function clearDraw(teamId: string) {
  await (await getStore()).clearDraw(teamId);
}

/**
 * Accounts are shared with the check-in app. Organizers may only touch people in
 * their own event (or fellow organizers), never the door staff's login.
 */
async function requirePerson(eventId: string, userId: string): Promise<User> {
  const user = await (await getStore()).getUser(userId);
  if (!user || (user.eventId !== eventId && user.role !== "admin")) {
    throw new AppError("USER_NOT_FOUND");
  }
  return user;
}

/**
 * One organizer manages the others. Named by a server setting, not by anything
 * in the database, so no organizer can hand themselves the title. Without the
 * setting, nobody has it.
 */
export function isMainAdmin(user: Pick<User, "role" | "email">): boolean {
  const main = getMainAdminEmail();
  return main !== null && user.role === "admin" && user.email.toLowerCase() === main;
}

function requireMainAdmin(user: User) {
  if (!isMainAdmin(user)) throw new AppError("MAIN_ADMIN_ONLY");
}

/** "unassigned" lets someone who used the wrong code enter the right one. */
export async function setRole(
  organizer: User,
  eventId: string,
  userId: string,
  role: Role,
) {
  // Locking yourself out of the control panel mid-event has no way back.
  if (userId === organizer.id) throw new AppError("OWN_ROLE");
  const person = await requirePerson(eventId, userId);
  if (role === "admin" || person.role === "admin") requireMainAdmin(organizer);
  await (await getStore()).updateUser(userId, {
    role,
    eventId: role === "unassigned" ? null : eventId,
    ...(role === "participant" ? {} : { projectId: null }),
  });
}

export async function removeFromTeam(eventId: string, userId: string) {
  const user = await requirePerson(eventId, userId);
  if (user.projectId) {
    await (await getStore()).releaseTeam(userId, user.projectId);
  }
}

/** Deletes the account. Their project stays, even with nobody left on it. */
export async function removePerson(organizer: User, eventId: string, userId: string) {
  if (userId === organizer.id) throw new AppError("OWN_ACCOUNT");
  const person = await requirePerson(eventId, userId);
  if (person.role === "admin") requireMainAdmin(organizer);
  await (await getStore()).deleteAccount(userId);
}

/** For people who forgot theirs: shown once to the organizer, never stored. */
export async function resetPassword(organizer: User, eventId: string, userId: string) {
  const person = await requirePerson(eventId, userId);
  // A new password is a way into the account. Your own is yours to change.
  if (person.role === "admin" && userId !== organizer.id) requireMainAdmin(organizer);
  const password = makeTemporaryPassword();
  await (await getStore()).setPassword(userId, password);
  return { password };
}

/**
 * A new account for a judge or an organizer, without giving them a code. Never
 * touches an account that already exists: that's `setRole`. The password is
 * shown once to the organizer who made it, never stored.
 */
export async function createAccount(
  organizer: User,
  eventId: string,
  input: { role: "judge" | "admin"; name: string; email: string },
) {
  if (input.role === "admin") requireMainAdmin(organizer);
  await requireEvent(eventId);
  const password = makeTemporaryPassword();
  const { name, email } = await (await getStore()).createAccount({
    name: input.name,
    email: input.email,
    password,
    role: input.role,
    eventId,
  });
  return { role: input.role, name, email, password };
}
