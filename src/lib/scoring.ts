import type {
  AppDatabase,
  EventConfig,
  JudgeScore,
  LeaderboardEntry,
  OrganizerChecklist,
  PeerBallot,
  Project,
  ProjectChecks,
  Role,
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

export function buildLeaderboard(
  db: AppDatabase,
  eventId: string,
): LeaderboardEntry[] {
  const event = db.events.find((e) => e.id === eventId);
  if (!event) return [];

  const projects = db.projects.filter((p) => p.eventId === eventId);
  const peerBallots = db.peerBallots.filter((b) => b.eventId === eventId);

  const entries: LeaderboardEntry[] = projects.map((project) => {
    const peer = peerPointsForProject(
      project.id,
      peerBallots,
      event.peerVotePoints,
    );
    const assigned = db.assignments.filter((a) => a.projectId === project.id);
    const judge = averageJudgeScore(project.id, db.judgeScores, event.rubric);

    // Judges' ranking is independent from Public's Choice (independent voters).
    const totalScore = project.vetoed ? 0 : judge.average;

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
    if (b.judgeScore !== a.judgeScore) return b.judgeScore - a.judgeScore;
    if (b.judgesCompleted !== a.judgesCompleted) {
      return b.judgesCompleted - a.judgesCompleted;
    }
    return a.project.name.localeCompare(b.project.name);
  });
}

export function buildPublicChoiceLeaderboard(
  db: AppDatabase,
  eventId: string,
): LeaderboardEntry[] {
  return buildLeaderboard(db, eventId).sort((a, b) => {
    if (a.disqualified !== b.disqualified) return a.disqualified ? 1 : -1;
    if (b.peerPoints !== a.peerPoints) return b.peerPoints - a.peerPoints;
    if (b.peerVotes !== a.peerVotes) return b.peerVotes - a.peerVotes;
    return a.project.name.localeCompare(b.project.name);
  });
}

export function validatePeerBallot(
  voterId: string,
  projectIds: string[],
  db: AppDatabase,
): string | null {
  const voter = db.users.find((u) => u.id === voterId);
  if (!voter) return "Voter not found.";
  if (voter.role !== "voter") {
    return "Only the voting track can cast peer votes — presenters cannot vote.";
  }
  if (!voter.eventId) return "Join an event with a voter code first.";

  const event = db.events.find((e) => e.id === voter.eventId);
  if (!event) return "Event not found.";
  if (event.phase !== "voting") {
    if (event.phase === "judging") {
      return "Voting is closed. The event is in the judging phase.";
    }
    return "Peer voting is only open during the voting phase.";
  }
  if (projectIds.length !== event.peerVoteLimit) {
    return `Select exactly ${event.peerVoteLimit} projects (top ${event.peerVoteLimit}).`;
  }
  const unique = new Set(projectIds);
  if (unique.size !== projectIds.length) {
    return "Duplicate projects in ballot are not allowed.";
  }

  for (const id of projectIds) {
    const project = db.projects.find((p) => p.id === id);
    if (!project || project.eventId !== event.id) {
      return `Unknown project for this event: ${id}`;
    }
    if (project.vetoed) return `Cannot vote for vetoed project: ${project.name}`;
    // Presenters shouldn't be voters, but double-block team membership.
    if (project.memberIds.includes(voterId)) {
      return "You cannot vote for a project you belong to.";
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
  };
}

export function canEditProject(
  project: Project,
  userId: string,
  phase: EventConfig["phase"],
  role?: Role,
): boolean {
  if (role === "admin") return true;
  if (!project.memberIds.includes(userId)) return false;
  return phase === "submission";
}

export function buildOrganizerChecklist(
  db: AppDatabase,
  eventId: string,
): OrganizerChecklist {
  const event = db.events.find((e) => e.id === eventId);
  const users = db.users.filter((u) => u.eventId === eventId);
  const projects = db.projects.filter((p) => p.eventId === eventId);
  const projectIds = new Set(projects.map((p) => p.id));
  const assignments = db.assignments.filter((a) => projectIds.has(a.projectId));

  return {
    hasEvent: Boolean(event),
    eventNamed: Boolean(event?.name?.trim()),
    codesReady: Boolean(
      event?.participantJoinCode &&
        event?.voterJoinCode &&
        event?.judgeInviteCode,
    ),
    hasParticipants: users.some((u) => u.role === "participant"),
    hasVoters: users.some((u) => u.role === "voter"),
    hasJudges: users.some((u) => u.role === "judge"),
    hasProjects: projects.length > 0,
    hasAssignments: assignments.length > 0,
    rubricReady: (event?.rubric.length ?? 0) > 0,
    phaseOpen: Boolean(
      event && event.phase !== "draft" && event.phase !== "closed",
    ),
  };
}
