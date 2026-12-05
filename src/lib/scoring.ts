import type {
  AppDatabase,
  EventConfig,
  JudgeScore,
  LeaderboardEntry,
  PeerBallot,
  Project,
  ProjectChecks,
  RubricCriterion,
} from "./types";

export function peerPointsForProject(
  projectId: string,
  ballots: PeerBallot[],
  pointsPerVote: number,
): { votes: number; points: number } {
  let votes = 0;
  for (const ballot of ballots) {
    if (ballot.projectIds.includes(projectId)) votes += 1;
  }
  return { votes, points: votes * pointsPerVote };
}

export function computeJudgeScore(
  scores: Record<string, number>,
  rubric: RubricCriterion[],
): number {
  if (rubric.length === 0) return 0;
  let weighted = 0;
  let totalWeight = 0;
  for (const criterion of rubric) {
    const raw = scores[criterion.id];
    if (typeof raw !== "number" || Number.isNaN(raw)) continue;
    const clamped = Math.max(0, Math.min(criterion.maxScore, raw));
    const normalized = criterion.maxScore > 0 ? clamped / criterion.maxScore : 0;
    weighted += normalized * criterion.weight;
    totalWeight += criterion.weight;
  }
  if (totalWeight === 0) return 0;
  // Scale to 0–100
  return (weighted / totalWeight) * 100;
}

export function averageJudgeScore(
  projectId: string,
  judgeScores: JudgeScore[],
  rubric: RubricCriterion[],
): { average: number; completed: number } {
  const relevant = judgeScores.filter((s) => s.projectId === projectId);
  if (relevant.length === 0) return { average: 0, completed: 0 };
  const sum = relevant.reduce(
    (acc, s) => acc + computeJudgeScore(s.scores, rubric),
    0,
  );
  return { average: sum / relevant.length, completed: relevant.length };
}

export function buildLeaderboard(db: AppDatabase): LeaderboardEntry[] {
  const { projects, peerBallots, judgeScores, assignments, event } = db;

  const entries: LeaderboardEntry[] = projects.map((project) => {
    const peer = peerPointsForProject(
      project.id,
      peerBallots,
      event.peerVotePoints,
    );
    const assigned = assignments.filter((a) => a.projectId === project.id);
    const judge = averageJudgeScore(project.id, judgeScores, event.rubric);

    // Combine: peer points + normalized judge score (judge contributes more weight)
    // Peer max roughly = teamCount * peerVotePoints; we keep absolute peer points
    // and add judge score (0-100). Organizers can sort by either column.
    const totalScore = project.vetoed
      ? 0
      : peer.points + judge.average;

    return {
      project,
      peerPoints: peer.points,
      peerVotes: peer.votes,
      judgeScore: judge.average,
      judgeScoreNormalized: judge.average,
      totalScore,
      judgesCompleted: judge.completed,
      judgesAssigned: assigned.length,
      disqualified: project.vetoed,
    };
  });

  return entries.sort((a, b) => {
    if (a.disqualified !== b.disqualified) return a.disqualified ? 1 : -1;
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.judgeScore !== a.judgeScore) return b.judgeScore - a.judgeScore;
    return b.peerPoints - a.peerPoints;
  });
}

export function validatePeerBallot(
  voterId: string,
  projectIds: string[],
  db: AppDatabase,
): string | null {
  const { event, projects, users } = db;
  if (event.phase !== "voting" && event.phase !== "judging") {
    return "Peer voting is only open during the voting/judging phases.";
  }
  if (projectIds.length !== event.peerVoteLimit) {
    return `Select exactly ${event.peerVoteLimit} projects (top ${event.peerVoteLimit}).`;
  }
  const unique = new Set(projectIds);
  if (unique.size !== projectIds.length) {
    return "Duplicate projects in ballot are not allowed.";
  }
  const voter = users.find((u) => u.id === voterId);
  if (!voter) return "Voter not found.";
  for (const id of projectIds) {
    const project = projects.find((p) => p.id === id);
    if (!project) return `Unknown project: ${id}`;
    if (project.vetoed) return `Cannot vote for vetoed project: ${project.name}`;
    if (project.memberIds.includes(voterId) || voter.projectId === id) {
      return "You cannot vote for your own project.";
    }
  }
  return null;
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

export function emptyChecks(): ProjectChecks {
  return {
    github: { status: "pending", message: "Not checked yet." },
    submission: { status: "pending", message: "Not checked yet." },
    website: { status: "pending", message: "Not checked yet." },
    ci: { status: "pending", message: "Not checked yet." },
    devpost: {
      status: "skipped",
      message: "No Devpost URL — on-platform submission is the source of truth.",
    },
  };
}

export function canEditProject(
  project: Project,
  userId: string,
  phase: EventConfig["phase"],
): boolean {
  if (!project.memberIds.includes(userId)) return false;
  return phase === "submission";
}
