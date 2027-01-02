import type {
  EventConfig,
  EventSnapshot,
  JudgeAssignment,
  JudgeScore,
  PeerBallot,
  PrizePick,
  Project,
  ProjectChecks,
  TeamDraw,
  User,
} from "../types";

export type NewAccount = {
  name: string;
  email: string;
  password: string;
  role: User["role"];
  eventId?: string;
};

export type ProjectPatch = Partial<Omit<Project, "id" | "eventId" | "ownerId" | "createdAt">>;
export type EventPatch = Partial<Omit<EventConfig, "id" | "createdAt">>;
export type UserPatch = {
  name?: string;
  role?: User["role"];
  eventId?: string | null;
  projectId?: string | null;
};

/**
 * Storage, one row at a time.
 *
 * Every write touches only the rows it is about. Nothing here may load the
 * database, change it in memory and write it back: with several people saving at
 * once (and several server instances), that erases other people's votes.
 */
export interface Store {
  readonly kind: "supabase" | "local";

  listEvents(): Promise<EventConfig[]>;
  getEvent(id: string): Promise<EventConfig | null>;
  insertEvent(event: EventConfig): Promise<void>;
  updateEvent(id: string, patch: EventPatch): Promise<EventConfig | null>;

  getUser(id: string): Promise<User | null>;
  /** Presenters currently on these teams. */
  listMembers(projectIds: string[]): Promise<User[]>;
  updateUser(id: string, patch: UserPatch): Promise<User | null>;
  /**
   * Puts a presenter on a team only if they are not on one already.
   * Returns false when someone (or another tab) got there first.
   */
  claimTeam(userId: string, projectId: string): Promise<boolean>;
  /** Takes a presenter off this team. No-op if they already moved on. */
  releaseTeam(userId: string, projectId: string): Promise<void>;

  /** Throws EMAIL_TAKEN or WEAK_PASSWORD. */
  createAccount(account: NewAccount): Promise<User>;
  /** Returns the user id. Throws BAD_CREDENTIALS or TOO_MANY_ATTEMPTS. */
  verifyPassword(email: string, password: string): Promise<string>;
  setPassword(userId: string, password: string): Promise<void>;
  /** For good, with their votes, scores and assignments. No-op if already gone. */
  deleteAccount(userId: string): Promise<void>;

  /** Projects that were started. A team without one is never in here. */
  listProjects(eventId: string): Promise<Project[]>;
  getProject(id: string): Promise<Project | null>;
  /** The same rows, with or without a project. */
  getTeam(id: string): Promise<Project | null>;
  findTeamByJoinCode(eventId: string, code: string): Promise<Project | null>;
  insertTeam(team: Project): Promise<void>;
  /** Gives the team its project. Returns false if it already has one. */
  startProject(teamId: string, name: string): Promise<boolean>;
  /**
   * With `ifUpdatedAt`, writes only if the row is unchanged since it was read;
   * returns null when it changed (or is gone) so the caller can re-read.
   */
  updateProject(
    id: string,
    patch: ProjectPatch,
    options?: { ifUpdatedAt?: string },
  ): Promise<Project | null>;
  /** Background results. Leaves `updatedAt` alone so it never causes a conflict. */
  setChecks(projectId: string, checks: ProjectChecks): Promise<void>;
  /** Erases the project, its photos and its scores. The team stays. */
  clearProject(id: string): Promise<void>;
  /** The team and everything it has. Its members are free to join another. */
  deleteTeam(id: string): Promise<void>;

  getDraw(teamId: string): Promise<TeamDraw | null>;
  /**
   * Takes a theme, or swaps it for another. Does nothing once the team has drawn.
   * Throws DRAW_CLOSED, NOT_ON_TEAM, THEME_GONE, or DRAW_LOCKED when everyone on
   * the team has already drawn with another one.
   */
  chooseTheme(eventId: string, teamId: string, userId: string, themeId: string): Promise<void>;
  /**
   * The team's first draw. The store picks, not the caller. Does nothing if they
   * have drawn. Throws DRAW_CLOSED or NOT_ON_TEAM.
   */
  drawTheme(eventId: string, teamId: string, userId: string): Promise<void>;
  /** The second and last draw. Does nothing without a first, or after a second. */
  redrawTheme(teamId: string, userId: string): Promise<void>;
  /** Takes these themes away from the teams that have them, who choose again. */
  resetDraws(eventId: string, themeIds: string[]): Promise<void>;
  /** Lets the team draw as if it never had. */
  clearDraw(teamId: string): Promise<void>;

  getBallot(voterId: string, eventId: string): Promise<PeerBallot | null>;
  saveBallot(ballot: PeerBallot): Promise<void>;

  listAssignmentsForJudge(judgeId: string): Promise<JudgeAssignment[]>;
  addAssignments(assignments: JudgeAssignment[]): Promise<void>;
  removeAssignments(assignments: JudgeAssignment[]): Promise<void>;
  listScoresByJudge(judgeId: string): Promise<JudgeScore[]>;
  listScoresForProject(projectId: string): Promise<JudgeScore[]>;
  saveScore(score: JudgeScore): Promise<void>;

  getPrizePick(eventId: string): Promise<PrizePick | null>;
  /** Replaces the event's earlier choice. */
  savePrizePick(pick: PrizePick): Promise<void>;

  getSnapshot(eventId: string): Promise<EventSnapshot | null>;

  uploadImage(
    path: string,
    bytes: Uint8Array,
    contentType: string,
  ): Promise<string>;
}
