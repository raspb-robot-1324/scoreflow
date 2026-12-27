export type Role = "unassigned" | "participant" | "voter" | "judge" | "entrepreneur" | "admin";

export type EventPhase =
  | "draft"
  | "submission"
  | "voting"
  | "judging"
  | "closed";

export const PHASES: EventPhase[] = [
  "draft",
  "submission",
  "voting",
  "judging",
  "closed",
];

export type CheckStatus = "pending" | "pass" | "warn" | "fail" | "skipped";

/** Message keys are translated in the UI, so stored checks stay bilingual. */
export type CheckCode =
  | "notChecked"
  | "noUrl"
  | "githubOk"
  | "githubInvalid"
  | "githubNotFound"
  | "githubUnverified"
  | "siteOk"
  | "siteLocalhost"
  | "siteDown"
  | "siteUnverified"
  | "ciOk"
  | "ciConfigOnly"
  | "ciNone"
  | "ciUnverified";

export interface CheckResult {
  status: CheckStatus;
  code?: CheckCode;
  /** Plain-English fallback, also used by rows written before `code` existed. */
  message: string;
  checkedAt?: string;
}

export interface ProjectChecks {
  github: CheckResult;
  website: CheckResult;
  ci: CheckResult;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Event this person joined (presenters, voters, judges). */
  eventId?: string;
  /** Presenter-only. This is the single source of truth for team membership. */
  projectId?: string;
}

export interface Project {
  id: string;
  eventId: string;
  /** Who created it. See `ownerOf`: they may have left the team since. */
  ownerId?: string;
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
  websiteUrl: string;
  videoUrl: string;
  /** First image is the cover. */
  imageUrls: string[];
  /** Floor booth / table number, organizer-assigned. */
  boothNumber?: string;
  /** Teammates without an account. */
  memberNames: string[];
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
  /** Favourite first: the order decides the points. */
  projectIds: string[];
  submittedAt: string;
}

/** The entrepreneurship team's choice for their prize. One per event. */
export interface PrizePick {
  eventId: string;
  projectId: string;
  /** Who chose last. */
  pickedBy: string;
  pickedAt: string;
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
  description: string;
  phase: EventPhase;
  /** Optional, informational: drives the countdown. Phases never move on their own. */
  phaseEndsAt?: string;
  participantJoinCode: string;
  voterJoinCode: string;
  judgeInviteCode: string;
  /** Empty until the prize migration has run. */
  entrepreneurJoinCode: string;
  /** Empty when the event has no co-organizer code. */
  organizerJoinCode: string;
  peerVoteLimit: number;
  /** What the last place on a ballot is worth. Each place above adds as much again. */
  peerVotePoints: number;
  rubric: RubricCriterion[];
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** What anyone, signed in or not, may know about an event. Never add codes here. */
export interface PublicEvent {
  id: string;
  name: string;
  phase: EventPhase;
  phaseEndsAt?: string;
  /** Lets open pages ignore an answer older than what they already show. */
  updatedAt: string;
}

/** Everything about one event, for organizers and results. */
export interface EventSnapshot {
  event: EventConfig;
  users: User[];
  projects: Project[];
  peerBallots: PeerBallot[];
  assignments: JudgeAssignment[];
  judgeScores: JudgeScore[];
  prizePick: PrizePick | null;
}

export interface LeaderboardEntry {
  projectId: string;
  /** Competition ranking (1, 1, 3). Null when disqualified or nothing to rank yet. */
  rank: number | null;
  tied: boolean;
  judgeScore: number;
  judgesCompleted: number;
  judgesAssigned: number;
  peerPoints: number;
  /** Ballots this project is on. */
  peerVotes: number;
  disqualified: boolean;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  /** Effective role for UI / access (may be a view-as preview). */
  role: Role;
  /** Real account role. */
  trueRole: Role;
  /** Active organizer preview role, if any. Previews are read-only. */
  viewAs?: Role;
  eventId?: string;
  projectId?: string;
}
