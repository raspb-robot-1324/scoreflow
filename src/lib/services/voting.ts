import { AppError } from "../errors";
import { canVote } from "../phase-access";
import { requiredPicks } from "../scoring";
import { getStore } from "../store";
import type { PeerBallot, User } from "../types";

/** Saves the voter's whole ballot, replacing their previous one. */
export async function castBallot(
  user: User,
  projectIds: string[],
): Promise<PeerBallot> {
  if (user.role !== "voter") throw new AppError("VOTERS_ONLY");
  if (!user.eventId) throw new AppError("JOIN_EVENT_FIRST");
  if (new Set(projectIds).size !== projectIds.length) {
    throw new AppError("BALLOT_DUPLICATE");
  }

  const store = await getStore();
  const projects = await store.listProjects(user.eventId);
  const votable = new Set(projects.filter((p) => !p.vetoed).map((p) => p.id));
  if (projectIds.some((id) => !votable.has(id))) {
    throw new AppError("BALLOT_PROJECT_GONE");
  }

  // Read the phase last, as close to the write as possible.
  const event = await store.getEvent(user.eventId);
  if (!event) throw new AppError("EVENT_NOT_FOUND");
  if (!canVote(event.phase, user)) throw new AppError("VOTING_CLOSED");
  const count = requiredPicks(event, votable.size);
  if (projectIds.length !== count) {
    throw new AppError("BALLOT_WRONG_COUNT", { count });
  }

  const ballot: PeerBallot = {
    voterId: user.id,
    eventId: event.id,
    projectIds,
    submittedAt: new Date().toISOString(),
  };
  await store.saveBallot(ballot);
  return ballot;
}
