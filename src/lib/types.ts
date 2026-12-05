export type Role = "unassigned" | "participant" | "voter" | "judge" | "admin";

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
  devpost: CheckResult;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Event this person joined (presenters, voters, judges). */
  eventId?: string;
  /** Presenter-only: project membership. */
  projectId?: string;
}

export interface Project {
  id: string;
  eventId: string;
  name: string;
  tagline: string;
  description: string;
  inspiration: string;
  howWeBuilt: string;
  challenges: string;
  accomplishments: string;
  whatsNext: string;
  tags: string[];
  builtWith: string[];
  githubUrl: string;
  websiteUrl?: string;
  videoUrl?: string;
  imageUrl?: string;
  /** Extra gallery images (Supabase Storage URLs). */
  imageUrls: string[];
  /** Floor booth / table number for in-person judging. */
  boothNumber?: string;
  devpostUrl?: string;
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
  eventId: string;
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

/**
 * Presenters (participants) submit projects.
 * Voters are a separate unrelated track — they peer-vote, they do not present.
 */
export interface EventConfig {
  id: string;
  name: string;
  slug: string;
  description: string;
  phase: EventPhase;
  /** Shared with presenting teams / hackers. */
  participantJoinCode: string;
  /** Shared with the unrelated voting track. */
  voterJoinCode: string;
  /** Shared with designated judges. */
  judgeInviteCode: string;
  /** Shared with co-organizers (promotes to admin). */
  organizerJoinCode: string;
  peerVoteLimit: number;
  peerVotePoints: number;
  rubric: RubricCriterion[];
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppDatabase {
  events: EventConfig[];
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
  /** Effective role for UI / access (may be a view-as preview). */
  role: Role;
  /** Real account role (admin when viewing as another track). */
  trueRole?: Role;
  /** Active admin preview role, if any. */
  viewAs?: Role;
  eventId?: string;
  projectId?: string;
}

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

export interface OrganizerChecklist {
  hasEvent: boolean;
  eventNamed: boolean;
  codesReady: boolean;
  hasParticipants: boolean;
  hasVoters: boolean;
  hasJudges: boolean;
  hasProjects: boolean;
  hasAssignments: boolean;
  rubricReady: boolean;
  phaseOpen: boolean;
}
