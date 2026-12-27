import { AppError } from "../errors";
import { canPickPrize } from "../phase-access";
import { prizeWinner } from "../scoring";
import { getStore } from "../store";
import type { EventConfig, PrizePick, User } from "../types";

/** The entrepreneurship team shares one choice: saving replaces the last one. */
export async function pickPrize(user: User, projectId: string): Promise<PrizePick> {
  if (user.role !== "entrepreneur") throw new AppError("ENTREPRENEURS_ONLY");
  if (!user.eventId) throw new AppError("JOIN_EVENT_FIRST");

  const store = await getStore();
  const project = await store.getProject(projectId);
  if (project?.eventId !== user.eventId) throw new AppError("PROJECT_NOT_FOUND");
  if (project.vetoed) throw new AppError("PROJECT_DISQUALIFIED");

  // Read the phase last, as close to the write as possible.
  const event = await store.getEvent(user.eventId);
  if (!event) throw new AppError("EVENT_NOT_FOUND");
  if (!canPickPrize(event.phase, user)) throw new AppError("PRIZE_CLOSED");

  const pick: PrizePick = {
    eventId: event.id,
    projectId,
    pickedBy: user.id,
    pickedAt: new Date().toISOString(),
  };
  await store.savePrizePick(pick);
  return pick;
}

/** The team's choice as it stands, for the pages. */
export async function loadPrize(event: EventConfig) {
  const store = await getStore();
  const pick = await store.getPrizePick(event.id);
  if (!pick) return { winner: null, author: null, lost: false };
  const [project, author] = await Promise.all([
    store.getProject(pick.projectId),
    store.getUser(pick.pickedBy),
  ]);
  const winner = prizeWinner({
    event,
    projects: project ? [project] : [],
    prizePick: pick,
    users: author ? [author] : [],
  });
  // `lost`: disqualified after it was chosen.
  return { winner, author, lost: Boolean(project?.vetoed) };
}
