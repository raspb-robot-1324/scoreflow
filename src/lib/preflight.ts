import { missingItems } from "./completeness";
import { countedBallots, countedScores, prizeWinner } from "./scoring";
import type { EventPhase, EventSnapshot } from "./types";

export interface Tally {
  projects: number;
  presenters: number;
  withoutTeam: number;
  voters: number;
  ballots: number;
  judges: number;
  scoresDone: number;
  scoresExpected: number;
  incomplete: number;
  withoutBooth: number;
  withoutJudge: number;
  /** The entrepreneurship team has signed up but hasn't chosen. */
  prizeMissing: boolean;
}

/** The numbers organizers look at, and what still needs attention. */
export function tally(snapshot: EventSnapshot): Tally {
  const { event, users, projects, assignments } = snapshot;
  const mine = users.filter((u) => u.eventId === event.id);
  const presenters = mine.filter((u) => u.role === "participant");
  const running = projects.filter((p) => !p.vetoed);
  const ids = new Set(running.map((p) => p.id));
  const scores = new Set(countedScores(snapshot).map((s) => `${s.judgeId}/${s.projectId}`));
  const expected = assignments.filter((a) => ids.has(a.projectId));
  const judged = new Set(expected.map((a) => a.projectId));
  return {
    projects: running.length,
    presenters: presenters.length,
    withoutTeam: presenters.filter((u) => !u.projectId).length,
    voters: mine.filter((u) => u.role === "voter").length,
    ballots: countedBallots(snapshot).length,
    judges: mine.filter((u) => u.role === "judge").length,
    scoresDone: expected.filter((a) => scores.has(`${a.judgeId}/${a.projectId}`)).length,
    scoresExpected: expected.length,
    incomplete: running.filter((p) => missingItems(p).length > 0).length,
    withoutBooth: running.filter((p) => !p.boothNumber).length,
    withoutJudge: running.filter((p) => !judged.has(p.id)).length,
    prizeMissing: mine.some((u) => u.role === "entrepreneur") && !prizeWinner(snapshot),
  };
}

export type Warning =
  | "noProjects"
  | "withoutTeam"
  | "incomplete"
  | "withoutBooth"
  | "withoutJudge"
  | "noVoters"
  | "missingScores"
  | "missingBallots"
  | "noPrize";

/** What to sort out before moving to `next`. Never blocks: organizers decide. */
export function warningsFor(next: EventPhase, now: Tally): { id: Warning; count: number }[] {
  const all: Record<Warning, number> = {
    noProjects: now.projects === 0 ? 1 : 0,
    withoutTeam: now.withoutTeam,
    incomplete: now.incomplete,
    withoutBooth: now.withoutBooth,
    withoutJudge: now.withoutJudge,
    noVoters: now.voters === 0 ? 1 : 0,
    missingScores: now.scoresExpected - now.scoresDone,
    missingBallots: Math.max(0, now.voters - now.ballots),
    noPrize: now.prizeMissing ? 1 : 0,
  };
  const relevant: Record<EventPhase, Warning[]> = {
    draft: [],
    submission: [],
    voting: ["noProjects", "withoutTeam", "incomplete", "withoutBooth", "withoutJudge", "noVoters"],
    judging: ["missingBallots", "withoutJudge"],
    closed: ["missingScores", "missingBallots", "noPrize"],
  };
  return relevant[next].map((id) => ({ id, count: all[id] })).filter((w) => w.count > 0);
}
