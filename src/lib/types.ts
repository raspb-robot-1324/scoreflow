export type Role = "participant" | "judge" | "admin";

export type EventPhase = "draft" | "submission" | "voting" | "judging" | "closed";

export type CheckStatus = "pending" | "pass" | "warn" | "fail" | "skipped";

export interface CheckResult {
  status: CheckStatus;
  message: string;
  checkedAt?: string;
  details?: Record<string, unknown>;
}

export interface ProjectChecks {
  github: CheckResult;
  devpost: CheckResult;
  website: CheckResult;
  ci: CheckResult;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  projectId?: string;
}

export interface Project {
  id: string;
  name: string;
  tagline: string;
  description: string;
  githubUrl: string;
  devpostUrl: string;
  websiteUrl?: string;
  imageUrl?: string;
  memberIds: string[];
  joinCode: string;
  checks: ProjectChecks;
  vetoed: boolean;
  vetoReason?: string;
  aiFlagged: boolean;
  aiFlagNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RubricCriterion {
  id: string;
  name: string;
  description: string;
  maxScore: number;
  weight: number;
}

export interface PeerBallot {
  voterId: string;
  projectIds: string[]; // exactly top 3 (or up to peerVoteLimit)
  submittedAt: string;
}

export interface JudgeAssignment {
  judgeId: string;
  projectId: string;
}

export interface JudgeScore {
  judgeId: string;
  projectId: string;
  scores: Record<string, number>; // criterionId -> score
  notes?: string;
  submittedAt: string;
}

export interface EventConfig {
  id: string;
  name: string;
  slug: string;
  phase: EventPhase;
  peerVoteLimit: number;
  peerVotePoints: number;
  rubric: RubricCriterion[];
}

export interface AppDatabase {
  event: EventConfig;
  users: User[];
  projects: Project[];
  peerBallots: PeerBallot[];
  assignments: JudgeAssignment[];
  judgeScores: JudgeScore[];
}

export interface LeaderboardEntry {
  project: Project;
  peerPoints: number;
  judgeScore: number;
  judgeScoreNormalized: number;
  totalScore: number;
  peerVotes: number;
  judgesCompleted: number;
  judgesAssigned: number;
  disqualified: boolean;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  projectId?: string;
}
