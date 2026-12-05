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
  submission: CheckResult;
  website: CheckResult;
  ci: CheckResult;
  /** Optional mirror — only runs when a Devpost URL is provided */
  devpost: CheckResult;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  projectId?: string;
}

/**
 * On-platform submission — everything teams would normally fill on Devpost,
 * hosted directly on BrébeufHx Judging / Podium.
 */
export interface Project {
  id: string;
  /** Project title */
  name: string;
  /** Elevator pitch / subtitle */
  tagline: string;
  /** "About the project" long description */
  description: string;
  /** Inspiration / problem statement */
  inspiration: string;
  /** How we built it */
  howWeBuilt: string;
  /** Challenges we ran into */
  challenges: string;
  /** Accomplishments we're proud of */
  accomplishments: string;
  /** What's next */
  whatsNext: string;
  /** Topic / track tags */
  tags: string[];
  /** Technologies / "Built with" */
  builtWith: string[];
  githubUrl: string;
  websiteUrl?: string;
  videoUrl?: string;
  imageUrl?: string;
  /** Optional external Devpost mirror */
  devpostUrl?: string;
  /** Extra teammate display names not yet linked to accounts */
  memberNames: string[];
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
  projectIds: string[];
  submittedAt: string;
}

export interface JudgeAssignment {
  judgeId: string;
  projectId: string;
}

export interface JudgeScore {
  judgeId: string;
  projectId: string;
  scores: Record<string, number>;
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

/** Parsed fields from an optional Devpost import */
export interface DevpostImportPayload {
  name?: string;
  tagline?: string;
  description?: string;
  inspiration?: string;
  howWeBuilt?: string;
  challenges?: string;
  accomplishments?: string;
  whatsNext?: string;
  tags?: string[];
  builtWith?: string[];
  githubUrl?: string;
  websiteUrl?: string;
  videoUrl?: string;
  imageUrl?: string;
  memberNames?: string[];
  devpostUrl: string;
  warnings: string[];
}
