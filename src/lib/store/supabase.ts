import { createClient, type PostgrestError } from "@supabase/supabase-js";
import type { SupabaseEnv } from "../env";
import { AppError, type ErrorCode, ERROR_STATUS } from "../errors";
import { normalizeChecks } from "../scoring";
import { blankProject, teamNameOf } from "../team";
import type {
  EventConfig,
  JudgeAssignment,
  JudgeScore,
  PeerBallot,
  PrizePick,
  Project,
  TeamDraw,
  User,
} from "../types";
import type { EventPatch, ProjectPatch, Store, UserPatch } from "./types";

type Row = Record<string, unknown>;

/** Column names, in one place. Reads and writes both go through these. */
const EVENT_COLUMNS: Record<keyof EventConfig, string> = {
  id: "id",
  name: "name",
  slug: "slug",
  description: "description",
  phase: "phase",
  phaseEndsAt: "phase_ends_at",
  participantJoinCode: "participant_join_code",
  voterJoinCode: "voter_join_code",
  judgeInviteCode: "judge_invite_code",
  entrepreneurJoinCode: "entrepreneur_join_code",
  organizerJoinCode: "organizer_join_code",
  peerVoteLimit: "peer_vote_limit",
  peerVotePoints: "peer_vote_points",
  rubric: "rubric",
  themes: "themes",
  themesReleased: "themes_released",
  ownerId: "owner_id",
  createdAt: "created_at",
  updatedAt: "updated_at",
};

/** `ownerId` lives in the old `member_ids` list, which always began with the creator. */
type ProjectRow = Omit<Project, "ownerId">;

const PROJECT_COLUMNS: Record<keyof ProjectRow, string> = {
  id: "id",
  eventId: "event_id",
  teamName: "team_name",
  started: "started",
  name: "name",
  tagline: "tagline",
  description: "description",
  inspiration: "inspiration",
  howWeBuilt: "how_we_built",
  challenges: "challenges",
  accomplishments: "accomplishments",
  whatsNext: "whats_next",
  tags: "tags",
  builtWith: "built_with",
  githubUrl: "github_url",
  websiteUrl: "website_url",
  videoUrl: "video_url",
  imageUrls: "image_urls",
  boothNumber: "booth_number",
  memberNames: "member_names",
  joinCode: "join_code",
  checks: "checks",
  vetoed: "vetoed",
  vetoReason: "veto_reason",
  aiFlagged: "ai_flagged",
  aiFlagNote: "ai_flag_note",
  createdAt: "created_at",
  updatedAt: "updated_at",
};

/** Cleared text fields are stored as null in these columns. */
const NULLABLE = new Set([
  "phase_ends_at",
  "entrepreneur_join_code",
  "organizer_join_code",
  "owner_id",
  "website_url",
  "video_url",
  "booth_number",
  "veto_reason",
  "ai_flag_note",
]);

function toRow<T extends object>(
  value: Partial<T>,
  columns: Record<keyof T, string>,
): Row {
  const row: Row = {};
  for (const key of Object.keys(value) as (keyof T)[]) {
    const column = columns[key];
    if (!column) continue;
    const cell = value[key];
    row[column] = NULLABLE.has(column) ? cell || null : cell;
  }
  return row;
}

const text = (value: unknown) => (typeof value === "string" ? value : "");
const optional = (value: unknown) => text(value) || undefined;
const list = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);

function toEvent(row: Row): EventConfig {
  return {
    id: text(row.id),
    name: text(row.name),
    slug: text(row.slug),
    description: text(row.description),
    phase: row.phase as EventConfig["phase"],
    phaseEndsAt: optional(row.phase_ends_at),
    participantJoinCode: text(row.participant_join_code),
    voterJoinCode: text(row.voter_join_code),
    judgeInviteCode: text(row.judge_invite_code),
    entrepreneurJoinCode: text(row.entrepreneur_join_code),
    organizerJoinCode: text(row.organizer_join_code),
    peerVoteLimit: Number(row.peer_vote_limit),
    peerVotePoints: Number(row.peer_vote_points),
    rubric: (row.rubric as EventConfig["rubric"]) ?? [],
    themes: (row.themes as EventConfig["themes"]) ?? [],
    themesReleased: Boolean(row.themes_released),
    ownerId: text(row.owner_id),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

function toUser(row: Row): User {
  return {
    id: text(row.id),
    name: text(row.name),
    email: text(row.email),
    role: row.role as User["role"],
    eventId: optional(row.event_id),
    projectId: optional(row.project_id),
  };
}

function toProject(row: Row): Project {
  // `image_url` is the old separate cover column; it becomes the first image.
  const images = [text(row.image_url), ...list(row.image_urls)].filter(Boolean);
  return {
    id: text(row.id),
    eventId: text(row.event_id),
    teamName: text(row.team_name),
    started: row.started !== false,
    ownerId: list(row.member_ids)[0],
    name: text(row.name),
    tagline: text(row.tagline),
    description: text(row.description),
    inspiration: text(row.inspiration),
    howWeBuilt: text(row.how_we_built),
    challenges: text(row.challenges),
    accomplishments: text(row.accomplishments),
    whatsNext: text(row.whats_next),
    tags: list(row.tags),
    builtWith: list(row.built_with),
    githubUrl: text(row.github_url),
    websiteUrl: text(row.website_url),
    videoUrl: text(row.video_url),
    imageUrls: [...new Set(images)],
    boothNumber: optional(row.booth_number),
    memberNames: list(row.member_names),
    joinCode: text(row.join_code),
    checks: normalizeChecks(row.checks),
    vetoed: Boolean(row.vetoed),
    vetoReason: optional(row.veto_reason),
    aiFlagged: Boolean(row.ai_flagged),
    aiFlagNote: optional(row.ai_flag_note),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

const toBallot = (row: Row): PeerBallot => ({
  voterId: text(row.voter_id),
  eventId: text(row.event_id),
  projectIds: list(row.project_ids),
  submittedAt: text(row.submitted_at),
});

const toAssignment = (row: Row): JudgeAssignment => ({
  judgeId: text(row.judge_id),
  projectId: text(row.project_id),
});

const toScore = (row: Row): JudgeScore => ({
  judgeId: text(row.judge_id),
  projectId: text(row.project_id),
  scores: (row.scores as JudgeScore["scores"]) ?? {},
  notes: optional(row.notes),
  submittedAt: text(row.submitted_at),
});

const toPrizePick = (row: Row): PrizePick => ({
  eventId: text(row.event_id),
  projectId: text(row.project_id),
  pickedBy: text(row.picked_by),
  pickedAt: text(row.picked_at),
});

const toDraw = (row: Row): TeamDraw => ({
  teamId: text(row.project_id),
  choiceId: text(row.choice_id),
  themeId: text(row.theme_id),
  previousId: optional(row.previous_id),
  draws: Number(row.draws),
  carried: Boolean(row.carried),
  drawnBy: optional(row.drawn_by),
  drawnAt: text(row.drawn_at),
});

const noTable = (error: PostgrestError | null) =>
  error?.code === "PGRST205" || error?.code === "42P01";
const noColumn = (error: PostgrestError | null, ...names: string[]) =>
  (error?.code === "PGRST204" || error?.code === "42703") &&
  names.some((name) => error.message.includes(name));
/** Until the teams migration runs, a team and its project are created together. */
const noTeamsYet = (error: PostgrestError | null) => noColumn(error, "team_name", "started");

/**
 * Saves an event, leaving out the entrepreneurship code if the database doesn't
 * have it yet: until the prize migration runs, everything else must still work.
 */
async function writeEvent<T extends { error: PostgrestError | null }>(
  row: Row,
  write: (row: Row) => PromiseLike<T>,
): Promise<T> {
  const result = await write(row);
  const { entrepreneur_join_code: code, ...rest } = row;
  const missing = code !== undefined && noColumn(result.error, "entrepreneur_join_code");
  return missing ? write(rest) : result;
}

/**
 * Turns a database error into something the UI can explain. Triggers in the
 * hardening migration raise our own codes; unique violations are named by index.
 */
function toAppError(error: PostgrestError, context: string): Error {
  const raised = Object.keys(ERROR_STATUS).find(
    (code) => error.message === code,
  ) as ErrorCode | undefined;
  if (raised) return new AppError(raised);
  if (error.code === "23505" && error.message.includes("booth")) {
    return new AppError("BOOTH_TAKEN");
  }
  if (noColumn(error, "phase_ends_at")) return new AppError("TIMER_NEEDS_MIGRATION");
  if (
    noColumn(error, "themes") ||
    (error.code === "22P02" && error.message.includes("event_phase"))
  ) {
    return new AppError("TEAMS_NEED_MIGRATION");
  }
  console.error(`[store] ${context}: ${error.code} ${error.message}`);
  return new AppError("UNAVAILABLE");
}

const PAGE = 1000;

export function createSupabaseStore(
  env: SupabaseEnv,
  /** Tests answer requests from an in-process Postgres instead of the network. */
  options: { fetch?: typeof fetch; pageSize?: number } = {},
): Store {
  const pageSize = options.pageSize ?? PAGE;
  const connect = () =>
    createClient(env.url, env.serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: options.fetch },
    });
  const sb = connect();

  /** One row or null. */
  async function one<T>(
    context: string,
    query: PromiseLike<{ data: Row | null; error: PostgrestError | null }>,
    map: (row: Row) => T,
  ): Promise<T | null> {
    const { data, error } = await query;
    if (error) throw toAppError(error, context);
    return data ? map(data) : null;
  }

  async function run(
    context: string,
    query: PromiseLike<{ error: PostgrestError | null }>,
  ): Promise<void> {
    const { error } = await query;
    if (error) throw toAppError(error, context);
  }

  /**
   * All matching rows. The API silently stops at 1000 rows per request, which
   * would quietly drop scores from the results, so read page by page.
   */
  async function all<T>(
    context: string,
    table: string,
    column: string,
    values: string[],
    orderBy: string[],
    map: (row: Row) => T,
  ): Promise<T[]> {
    if (values.length === 0) return [];
    const rows: T[] = [];
    for (let from = 0; ; from += pageSize) {
      let query = sb.from(table).select("*").in(column, values);
      for (const key of orderBy) query = query.order(key);
      const { data, error } = await query.range(from, from + pageSize - 1);
      // No table before the teams migration: nobody has drawn anything.
      if (table === "team_draws" && noTable(error)) return [];
      if (error) throw toAppError(error, context);
      rows.push(...(data as Row[]).map(map));
      if (data.length < pageSize) return rows;
    }
  }

  /** Always later than `previous`, so a changed row never looks unchanged. */
  const now = (previous?: string) =>
    new Date(Math.max(Date.now(), previous ? Date.parse(previous) + 1 : 0)).toISOString();

  const listTeams = (eventId: string) =>
    all("listTeams", "projects", "event_id", [eventId], ["created_at", "id"], toProject);
  const getTeam = (id: string) =>
    one("getTeam", sb.from("projects").select("*").eq("id", id).maybeSingle(), toProject);

  /** Only unreachable files are left behind if this fails: log it and go on. */
  async function removePhotos(id: string) {
    const bucket = sb.storage.from("project-images");
    const { data: files, error } = await bucket.list(id, { limit: 1000 });
    const paths = (files ?? []).map((file) => `${id}/${file.name}`);
    const failure = error ?? (paths.length > 0 ? (await bucket.remove(paths)).error : null);
    if (failure) console.error(`[store] photos of ${id}: ${failure.message}`);
  }

  /** What judges and the entrepreneurship team did with this project. */
  async function removeVerdicts(id: string) {
    for (const table of ["judge_scores", "judge_assignments", "prize_picks"]) {
      const { error } = await sb.from(table).delete().eq("project_id", id);
      if (error && !noTable(error)) throw toAppError(error, "removeVerdicts");
    }
  }

  /** The team's row, unless it has one. */
  const startDraw = (row: Row) =>
    run(
      "startDraw",
      sb.from("team_draws").upsert(row, { onConflict: "project_id", ignoreDuplicates: true }),
    );
  const changeDraw = (teamId: string, row: Row) =>
    sb.from("team_draws").update(row).eq("project_id", teamId);

  async function deleteTeam(id: string) {
    await run("deleteTeam", sb.from("profiles").update({ project_id: null }).eq("project_id", id));
    await removeVerdicts(id);
    await run("deleteTeam", sb.from("projects").delete().eq("id", id));
    await removePhotos(id);
  }

  return {
    kind: "supabase",

    async listEvents() {
      const { data, error } = await sb
        .from("events")
        .select("*")
        .order("created_at");
      if (error) throw toAppError(error, "listEvents");
      return (data as Row[]).map(toEvent);
    },
    getEvent: (id) =>
      one("getEvent", sb.from("events").select("*").eq("id", id).maybeSingle(), toEvent),
    insertEvent(event) {
      const row = toRow<EventConfig>(event, EVENT_COLUMNS);
      if (!row.phase_ends_at) delete row.phase_ends_at;
      // The database's own defaults, and it may not have these columns yet.
      if (event.themes.length === 0) delete row.themes;
      if (!event.themesReleased) delete row.themes_released;
      return run("insertEvent", writeEvent(row, (r) => sb.from("events").insert(r)));
    },
    updateEvent(id, patch: EventPatch) {
      const row = { ...toRow<EventConfig>(patch, EVENT_COLUMNS), updated_at: now() };
      return one(
        "updateEvent",
        writeEvent(row, (r) => sb.from("events").update(r).eq("id", id).select("*").maybeSingle()),
        toEvent,
      );
    },

    getUser: (id) =>
      one("getUser", sb.from("profiles").select("*").eq("id", id).maybeSingle(), toUser),
    listMembers: (projectIds) =>
      all("listMembers", "profiles", "project_id", projectIds, ["created_at", "id"], toUser),
    updateUser(id, patch: UserPatch) {
      const row: Row = { updated_at: now() };
      if (patch.name !== undefined) row.name = patch.name;
      if (patch.role !== undefined) row.role = patch.role;
      if (patch.eventId !== undefined) row.event_id = patch.eventId;
      if (patch.projectId !== undefined) row.project_id = patch.projectId;
      return one(
        "updateUser",
        sb.from("profiles").update(row).eq("id", id).select("*").maybeSingle(),
        toUser,
      );
    },
    async claimTeam(userId, projectId) {
      const claimed = await one(
        "claimTeam",
        sb
          .from("profiles")
          .update({ project_id: projectId, updated_at: now() })
          .eq("id", userId)
          .is("project_id", null)
          .select("*")
          .maybeSingle(),
        toUser,
      );
      return claimed !== null;
    },
    releaseTeam: (userId, projectId) =>
      run(
        "releaseTeam",
        sb
          .from("profiles")
          .update({ project_id: null, updated_at: now() })
          .eq("id", userId)
          .eq("project_id", projectId),
      ),

    async createAccount({ name, email, password, role, eventId }) {
      // The admin endpoint skips confirmation emails and per-IP sign-up limits,
      // which a whole room behind one school network would otherwise hit.
      const { data, error } = await sb.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { name },
      });
      if (error || !data.user) {
        if (error?.code === "email_exists" || error?.code === "user_already_exists") {
          throw new AppError("EMAIL_TAKEN");
        }
        if (error?.code === "weak_password") throw new AppError("WEAK_PASSWORD");
        if (error?.code === "email_address_invalid" || error?.code === "validation_failed") {
          throw new AppError("INVALID_INPUT", { field: "email" });
        }
        console.error(`[store] createAccount: ${error?.code} ${error?.message}`);
        throw new AppError("UNAVAILABLE");
      }
      // A database trigger may have created the profile already: upsert either way.
      const user = await one(
        "createAccount",
        sb
          .from("profiles")
          .upsert({
            id: data.user.id,
            name,
            email,
            role,
            event_id: eventId ?? null,
            updated_at: now(),
          })
          .select("*")
          .maybeSingle(),
        toUser,
      ).catch(async (failure) => {
        // Don't leave a login without a profile: the person could never retry.
        await sb.auth.admin.deleteUser(data.user.id);
        throw failure;
      });
      if (!user) throw new AppError("UNAVAILABLE");
      return user;
    },
    async verifyPassword(email, password) {
      // A separate client: signing in changes which key a client sends.
      const { auth } = connect();
      const { data, error } = await auth.signInWithPassword({ email, password });
      if (data?.user) return data.user.id;
      if (error?.status === 429) throw new AppError("TOO_MANY_ATTEMPTS");
      if (error?.status && error.status < 500) throw new AppError("BAD_CREDENTIALS");
      console.error(`[store] verifyPassword: ${error?.code} ${error?.message}`);
      throw new AppError("UNAVAILABLE");
    },
    async setPassword(userId, password) {
      const { error } = await sb.auth.admin.updateUserById(userId, { password });
      if (error?.code === "weak_password") throw new AppError("WEAK_PASSWORD");
      if (error) {
        console.error(`[store] setPassword: ${error.code} ${error.message}`);
        throw new AppError("UNAVAILABLE");
      }
    },
    async deleteAccount(userId) {
      // The database removes the profile, votes, scores and assignments with it.
      const { error } = await sb.auth.admin.deleteUser(userId);
      if (error && error.code !== "user_not_found") {
        console.error(`[store] deleteAccount: ${error.code} ${error.message}`);
        throw new AppError("UNAVAILABLE");
      }
    },

    listProjects: async (eventId) => (await listTeams(eventId)).filter((team) => team.started),
    async getProject(id) {
      const team = await getTeam(id);
      return team?.started ? team : null;
    },
    getTeam,
    findTeamByJoinCode: (eventId, code) =>
      one(
        "findTeamByJoinCode",
        sb
          .from("projects")
          .select("*")
          .eq("event_id", eventId)
          .eq("join_code", code)
          .limit(1)
          .maybeSingle(),
        toProject,
      ),
    async insertTeam(project) {
      const { team_name, started, ...rest } = toRow<ProjectRow>(project, PROJECT_COLUMNS);
      // Only the creator: who is on the team is in profiles.project_id.
      const row = { ...rest, member_ids: project.ownerId ? [project.ownerId] : [] };
      const { error } = await sb.from("projects").insert({ ...row, team_name, started });
      if (!error) return;
      if (!noTeamsYet(error)) throw toAppError(error, "insertTeam");
      await run(
        "insertTeam",
        sb.from("projects").insert({ ...row, name: project.name || teamNameOf(project) }),
      );
    },
    async startProject(teamId, name) {
      const { data, error } = await sb
        .from("projects")
        .update({ started: true, name, updated_at: now() })
        .eq("id", teamId)
        .eq("started", false)
        .select("*")
        .maybeSingle();
      if (error && !noTeamsYet(error)) throw toAppError(error, "startProject");
      return data !== null;
    },
    updateProject(id, patch: ProjectPatch, options) {
      const row: Row = {
        ...toRow<ProjectRow>(patch, PROJECT_COLUMNS),
        updated_at: now(options?.ifUpdatedAt),
      };
      if (patch.imageUrls) row.image_url = null;
      let query = sb.from("projects").update(row).eq("id", id);
      if (options?.ifUpdatedAt) query = query.eq("updated_at", options.ifUpdatedAt);
      return one("updateProject", query.select("*").maybeSingle(), toProject);
    },
    setChecks: (projectId, checks) =>
      run("setChecks", sb.from("projects").update({ checks }).eq("id", projectId)),
    async clearProject(id) {
      const team = await getTeam(id);
      if (!team) return;
      const blank = { teamName: teamNameOf(team), ...blankProject(now(team.updatedAt)) };
      const { error } = await sb
        .from("projects")
        .update({ ...toRow<ProjectRow>(blank, PROJECT_COLUMNS), image_url: null })
        .eq("id", id);
      if (noTeamsYet(error)) return deleteTeam(id);
      if (error) throw toAppError(error, "clearProject");
      await removeVerdicts(id);
      // Photos last, so no page ever points at a missing one.
      await removePhotos(id);
    },
    deleteTeam,

    async getDraw(teamId) {
      const { data, error } = await sb
        .from("team_draws")
        .select("*")
        .eq("project_id", teamId)
        .maybeSingle();
      if (noTable(error)) return null;
      if (error) throw toAppError(error, "getDraw");
      return data ? toDraw(data) : null;
    },
    // The rules are in bhx_draw(), which handles one team at a time: pressing
    // twice, or two teammates pressing together, can't give a second draw.
    async chooseTheme(eventId, teamId, userId, themeId) {
      const choice = { choice_id: themeId, drawn_by: userId };
      await startDraw({ event_id: eventId, project_id: teamId, draws: 0, ...choice });
      await run("chooseTheme", changeDraw(teamId, choice));
    },
    async drawTheme(eventId, teamId, userId) {
      await startDraw({ event_id: eventId, project_id: teamId, draws: 1, drawn_by: userId });
      await run("drawTheme", changeDraw(teamId, { draws: 1, drawn_by: userId, drawn_at: now() }).eq("draws", 0));
      // They had drawn before, and come back from a theme.
      await run("drawTheme", changeDraw(teamId, { choice_id: "", drawn_by: userId }).neq("choice_id", ""));
    },
    redrawTheme: (teamId, userId) =>
      run(
        "redrawTheme",
        sb
          .from("team_draws")
          .update({ draws: 2, choice_id: "", drawn_by: userId, drawn_at: now() })
          .eq("project_id", teamId)
          .eq("draws", 1),
      ),
    async resetDraws(eventId, themeIds) {
      if (themeIds.length === 0) return;
      await run(
        "resetDraws",
        sb
          .from("team_draws")
          .update({ theme_id: "", previous_id: null, draws: 0, carried: false })
          .eq("event_id", eventId)
          .in("theme_id", themeIds),
      );
    },
    clearDraw: (teamId) =>
      run("clearDraw", sb.from("team_draws").delete().eq("project_id", teamId)),

    getBallot: (voterId, eventId) =>
      one(
        "getBallot",
        sb
          .from("peer_ballots")
          .select("*")
          .eq("voter_id", voterId)
          .eq("event_id", eventId)
          .maybeSingle(),
        toBallot,
      ),
    saveBallot: (ballot) =>
      run(
        "saveBallot",
        sb.from("peer_ballots").upsert(
          {
            voter_id: ballot.voterId,
            event_id: ballot.eventId,
            project_ids: ballot.projectIds,
            submitted_at: ballot.submittedAt,
          },
          { onConflict: "voter_id,event_id" },
        ),
      ),

    listAssignmentsForJudge: (judgeId) =>
      all("listAssignments", "judge_assignments", "judge_id", [judgeId], ["project_id"], toAssignment),
    async addAssignments(assignments) {
      if (assignments.length === 0) return;
      await run(
        "addAssignments",
        sb.from("judge_assignments").upsert(
          assignments.map((a) => ({ judge_id: a.judgeId, project_id: a.projectId })),
          { onConflict: "judge_id,project_id", ignoreDuplicates: true },
        ),
      );
    },
    async removeAssignments(assignments) {
      const projectsOf = new Map<string, string[]>();
      for (const { judgeId, projectId } of assignments) {
        projectsOf.set(judgeId, [...(projectsOf.get(judgeId) ?? []), projectId]);
      }
      await Promise.all(
        [...projectsOf].map(([judgeId, projectIds]) =>
          run(
            "removeAssignments",
            sb
              .from("judge_assignments")
              .delete()
              .eq("judge_id", judgeId)
              .in("project_id", projectIds),
          ),
        ),
      );
    },
    listScoresByJudge: (judgeId) =>
      all("listScoresByJudge", "judge_scores", "judge_id", [judgeId], ["project_id"], toScore),
    listScoresForProject: (projectId) =>
      all("listScoresForProject", "judge_scores", "project_id", [projectId], ["judge_id"], toScore),
    saveScore: (score) =>
      run(
        "saveScore",
        sb.from("judge_scores").upsert(
          {
            judge_id: score.judgeId,
            project_id: score.projectId,
            scores: score.scores,
            notes: score.notes || null,
            submitted_at: score.submittedAt,
          },
          { onConflict: "judge_id,project_id" },
        ),
      ),

    async getPrizePick(eventId) {
      const { data, error } = await sb
        .from("prize_picks")
        .select("*")
        .eq("event_id", eventId)
        .maybeSingle();
      // No table before the prize migration: nobody has chosen anything.
      if (noTable(error)) return null;
      if (error) throw toAppError(error, "getPrizePick");
      return data ? toPrizePick(data) : null;
    },
    savePrizePick: (pick) =>
      run(
        "savePrizePick",
        sb.from("prize_picks").upsert(
          {
            event_id: pick.eventId,
            project_id: pick.projectId,
            picked_by: pick.pickedBy,
            picked_at: pick.pickedAt,
          },
          { onConflict: "event_id" },
        ),
      ),

    async getSnapshot(eventId) {
      const event = await this.getEvent(eventId);
      if (!event) return null;
      const [members, organizers, teams, draws, peerBallots, prizePick] = await Promise.all([
        all("snapshot", "profiles", "event_id", [eventId], ["created_at", "id"], toUser),
        all("snapshot", "profiles", "role", ["admin"], ["created_at", "id"], toUser),
        listTeams(eventId),
        all("snapshot", "team_draws", "event_id", [eventId], ["drawn_at", "id"], toDraw),
        all("snapshot", "peer_ballots", "event_id", [eventId], ["voter_id"], toBallot),
        this.getPrizePick(eventId),
      ]);
      const projects = teams.filter((team) => team.started);
      const ids = projects.map((project) => project.id);
      const [assignments, judgeScores] = await Promise.all([
        all("snapshot", "judge_assignments", "project_id", ids, ["project_id", "judge_id"], toAssignment),
        all("snapshot", "judge_scores", "project_id", ids, ["project_id", "judge_id"], toScore),
      ]);
      const users = [
        ...new Map([...members, ...organizers].map((user) => [user.id, user])).values(),
      ];
      return {
        event,
        users,
        projects,
        teams,
        draws: draws.filter((draw) => draw.teamId),
        peerBallots,
        assignments,
        judgeScores,
        prizePick,
      };
    },

    async uploadImage(path, bytes, contentType) {
      const bucket = sb.storage.from("project-images");
      const { error } = await bucket.upload(path, bytes, {
        contentType,
        cacheControl: "31536000",
        upsert: false,
      });
      if (error) {
        console.error(`[store] uploadImage: ${error.message}`);
        throw new AppError("UNAVAILABLE");
      }
      return bucket.getPublicUrl(path).data.publicUrl;
    },
  };
}
