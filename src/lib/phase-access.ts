import type { EventPhase, Role } from "./types";

type Viewer = { role: Role } | null | undefined;
type Phase = EventPhase | null | undefined;

export const isStaff = (viewer: Viewer) =>
  viewer?.role === "admin" || viewer?.role === "judge";

/**
 * Who may see projects.
 * - draft, teams: organizers and judges
 * - submission, voting, judging: everyone, signed in or not (public gallery)
 * - closed: organizers
 */
export function canBrowseProjects(phase: Phase, viewer: Viewer): boolean {
  if (!phase) return false;
  if (viewer?.role === "admin") return true;
  if (phase === "closed") return false;
  if (phase === "draft" || phase === "teams") return viewer?.role === "judge";
  return true;
}

/** Create, join or leave a team, and draw a theme. Late teams can during submissions. */
export const canFormTeams = (phase: Phase): boolean =>
  phase === "teams" || phase === "submission";

/** Create or edit write-ups. Organizers can always edit. */
export function canEditSubmissions(phase: Phase, viewer: Viewer): boolean {
  if (viewer?.role === "admin") return true;
  return viewer?.role === "participant" && phase === "submission";
}

export function canVote(phase: Phase, viewer: Viewer): boolean {
  return viewer?.role === "voter" && phase === "voting";
}

/** Judges can score while the room votes, and after. */
export function canScore(phase: Phase, viewer: Viewer): boolean {
  return isStaff(viewer) && (phase === "voting" || phase === "judging");
}

/** The entrepreneurship team visits the tables at the same time as the judges. */
export function canPickPrize(phase: Phase, viewer: Viewer): boolean {
  return viewer?.role === "entrepreneur" && (phase === "voting" || phase === "judging");
}

/** Vetoes, AI flags, link checks and rankings stay between organizers and judges. */
export const canSeeModeration = isStaff;
export const canSeeResults = isStaff;
