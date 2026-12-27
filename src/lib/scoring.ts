import type {
  CheckResult,
  EventConfig,
  EventSnapshot,
  JudgeScore,
  LeaderboardEntry,
  PeerBallot,
  Project,
  ProjectChecks,
  RubricCriterion,
} from "./types";

/** Weighted rubric result out of 100. */
export function computeJudgeScore(
  scores: Record<string, number>,
  rubric: RubricCriterion[],
): number {
  let weighted = 0;
  let totalWeight = 0;
  for (const criterion of rubric) {
    const raw = scores[criterion.id];
    if (typeof raw !== "number" || !Number.isFinite(raw)) continue;
    const clamped = Math.max(0, Math.min(criterion.maxScore, raw));
    weighted += (clamped / criterion.maxScore) * criterion.weight;
    totalWeight += criterion.weight;
  }
  return totalWeight === 0 ? 0 : (weighted / totalWeight) * 100;
}

/** What gets compared and displayed. Two teams both showing 84.5 are tied. */
export function roundScore(score: number): number {
  return Math.round(score * 10) / 10;
}

/**
 * Ballots and scores count only while their author still has the right role, so
 * correcting someone who used the wrong code also corrects the results.
 */
export function countedBallots(snapshot: EventSnapshot) {
  const voters = new Set(
    snapshot.users.filter((u) => u.role === "voter").map((u) => u.id),
  );
  return snapshot.peerBallots.filter((b) => voters.has(b.voterId));
}

export function countedScores(snapshot: EventSnapshot): JudgeScore[] {
  const judges = new Set(
    snapshot.users
      .filter((u) => u.role === "judge" || u.role === "admin")
      .map((u) => u.id),
  );
  return snapshot.judgeScores.filter((s) => judges.has(s.judgeId));
}

/** Who wins the entrepreneurship prize. Nobody if that project is disqualified. */
export function prizeWinner({
  event,
  projects,
  prizePick,
  users,
}: Pick<EventSnapshot, "event" | "projects" | "prizePick" | "users">): Project | null {
  const author = users.find((u) => u.id === prizePick?.pickedBy);
  if (author?.role !== "entrepreneur" || author.eventId !== event.id) return null;
  return projects.find((p) => p.id === prizePick?.projectId && !p.vetoed) ?? null;
}

function rank(
  entries: LeaderboardEntry[],
  value: (entry: LeaderboardEntry) => number,
  names: Map<string, string>,
): LeaderboardEntry[] {
  const byName = (a: LeaderboardEntry, b: LeaderboardEntry) =>
    (names.get(a.projectId) ?? "").localeCompare(names.get(b.projectId) ?? "");
  const sorted = [...entries].sort((a, b) => {
    if (a.disqualified !== b.disqualified) return a.disqualified ? 1 : -1;
    return value(b) - value(a) || byName(a, b);
  });
  const eligible = sorted.filter((e) => !e.disqualified && value(e) > 0);
  return sorted.map((entry) => {
    if (entry.disqualified || value(entry) <= 0) {
      return { ...entry, rank: null, tied: false };
    }
    const own = value(entry);
    return {
      ...entry,
      rank: 1 + eligible.filter((e) => value(e) > own).length,
      tied: eligible.filter((e) => value(e) === own).length > 1,
    };
  });
}

/** What each place on a ballot is worth, from first to last: 3, 2, 1. */
export function placePoints(
  event: Pick<EventConfig, "peerVoteLimit" | "peerVotePoints">,
): number[] {
  return Array.from(
    { length: event.peerVoteLimit },
    (_, i) => (event.peerVoteLimit - i) * event.peerVotePoints,
  );
}

/**
 * A ballot's picks, best first. When a pick leaves the running the ones after it
 * move up, so nobody's ballot is worth less because a team was disqualified.
 */
export function rankedPicks(
  ballot: Pick<PeerBallot, "projectIds"> | null,
  projects: Pick<Project, "id" | "vetoed">[],
): string[] {
  const votable = new Set(projects.filter((p) => !p.vetoed).map((p) => p.id));
  return (ballot?.projectIds ?? []).filter((id) => votable.has(id));
}

/** Two independent rankings: judges' rubric, and Public's Choice. */
export function buildResults(snapshot: EventSnapshot): {
  judges: LeaderboardEntry[];
  publicChoice: LeaderboardEntry[];
} {
  const { event, projects, assignments } = snapshot;
  const ballots = countedBallots(snapshot);
  const scores = countedScores(snapshot);

  const worth = placePoints(event);
  const votes = new Map(projects.map((p) => [p.id, { ballots: 0, points: 0 }]));
  for (const ballot of ballots) {
    rankedPicks(ballot, projects)
      .slice(0, worth.length)
      .forEach((id, place) => {
        const own = votes.get(id)!;
        own.ballots += 1;
        own.points += worth[place];
      });
  }

  const entries: LeaderboardEntry[] = projects.map((project) => {
    const own = scores.filter((s) => s.projectId === project.id);
    const total = own.reduce(
      (sum, s) => sum + computeJudgeScore(s.scores, event.rubric),
      0,
    );
    // Someone may have scored without an assignment (an organizer): count them.
    const judges = new Set([
      ...assignments.filter((a) => a.projectId === project.id).map((a) => a.judgeId),
      ...own.map((s) => s.judgeId),
    ]);
    return {
      projectId: project.id,
      rank: null,
      tied: false,
      judgeScore: own.length ? roundScore(total / own.length) : 0,
      judgesCompleted: own.length,
      judgesAssigned: judges.size,
      peerVotes: votes.get(project.id)!.ballots,
      peerPoints: votes.get(project.id)!.points,
      disqualified: project.vetoed,
    };
  });

  const names = new Map(projects.map((p) => [p.id, p.name]));
  return {
    judges: rank(entries, (e) => e.judgeScore, names),
    publicChoice: rank(entries, (e) => e.peerPoints, names),
  };
}

/** How many picks a ballot needs: the event limit, or fewer if there are fewer projects. */
export function requiredPicks(
  event: Pick<EventConfig, "peerVoteLimit">,
  votableCount: number,
): number {
  return Math.min(event.peerVoteLimit, votableCount);
}

export function defaultRubric(): RubricCriterion[] {
  return [
    {
      id: "impact",
      name: "Impact",
      description: "How meaningfully does this address a real problem?",
      maxScore: 10,
      weight: 1.25,
    },
    {
      id: "innovation",
      name: "Innovation",
      description: "Originality of the idea and approach.",
      maxScore: 10,
      weight: 1,
    },
    {
      id: "technical",
      name: "Technical execution",
      description: "Code quality, architecture, and polish of the build.",
      maxScore: 10,
      weight: 1.25,
    },
    {
      id: "design",
      name: "Design & UX",
      description: "Clarity, usability, and visual craft.",
      maxScore: 10,
      weight: 1,
    },
    {
      id: "presentation",
      name: "Demo & presentation",
      description: "How clearly the team communicates the project.",
      maxScore: 10,
      weight: 0.75,
    },
  ];
}

const NOT_CHECKED: CheckResult = {
  status: "pending",
  code: "notChecked",
  message: "Not checked yet.",
};

export function emptyChecks(): ProjectChecks {
  return { github: NOT_CHECKED, website: NOT_CHECKED, ci: NOT_CHECKED };
}

/** Stored checks may be missing keys or predate message codes. */
export function normalizeChecks(raw: unknown): ProjectChecks {
  const checks = (raw ?? {}) as Partial<ProjectChecks>;
  return {
    github: checks.github ?? NOT_CHECKED,
    website: checks.website ?? NOT_CHECKED,
    ci: checks.ci ?? NOT_CHECKED,
  };
}
