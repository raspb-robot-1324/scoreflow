export type Role = "unassigned" | "participant" | "voter" | "judge" | "entrepreneur" | "admin";

export type EventPhase =
  | "draft"
  | "teams"
  | "submission"
  | "voting"
  | "judging"
  | "closed";

export const PHASES: EventPhase[] = [
  "draft",
  "teams",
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
  /** Presenter-only: their team, whether or not it has started its project. */
  projectId?: string;
}

/**
 * A team and its project, in one row. The team comes first: until `started`,
 * there is no project, and only the functions named after teams return it.
 */
export interface Project {
  id: string;
  eventId: string;
  /** Empty on projects from before teams had their own name. See `teamNameOf`. */
  teamName: string;
  started: boolean;
  /** Who created the team. See `ownerOf`: they may have left the team since. */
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

/**
 * What a team's project has to follow. Organizers write them, and can change
 * them at any time.
 * - theme: teams choose it
 * - constraint: a surprise, only for teams that choose to draw one
 */
export interface Theme {
  id: string;
  kind: "theme" | "constraint";
  nameFr: string;
  nameEn: string;
  /** One line of explanation. Optional. */
  textFr: string;
  textEn: string;
}

/**
 * The path a team is on, and the constraint it drew, which it keeps: it can go to
 * a theme and back. See `pathId` for the one that counts.
 */
export interface TeamDraw {
  teamId: string;
  /** The theme they chose. Empty on the constraint path. */
  choiceId: string;
  /** The constraint they drew. Empty until they do, or if organizers remove it. */
  themeId: string;
  /** What they had before drawing again. */
  previousId?: string;
  /** How many times they've drawn: 0, 1, or 2 once they've drawn again. */
  draws: number;
  /** A teammate had already drawn with another team: they brought that constraint along. */
  carried: boolean;
  /** Who pressed the button last. */
  drawnBy?: string;
  drawnAt: string;
}

/**
 * - off: nothing to choose, so nothing is shown
 * - soon: ready, but not released
 * - open: teams can choose and draw
 */
export type ThemesStatus = "off" | "soon" | "open";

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
  /** Secret until released. Constraints stay secret until a team draws one. */
  themes: Theme[];
  /** The organizers' button. Nobody can choose or draw before it. */
  themesReleased: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** What anyone, signed in or not, may know about an event. Never add codes or themes here. */
export interface PublicEvent {
  id: string;
  name: string;
  phase: EventPhase;
  phaseEndsAt?: string;
  themes: ThemesStatus;
  /** Lets open pages ignore an answer older than what they already show. */
  updatedAt: string;
}

/** Everything about one event, for organizers and results. */
export interface EventSnapshot {
  event: EventConfig;
  users: User[];
  /** Teams with a project. */
  projects: Project[];
  /** Every team, with or without one. */
  teams: Project[];
  draws: TeamDraw[];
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
