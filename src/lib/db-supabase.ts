import { emptyChecks } from "./scoring";
import { createDataSupabase } from "./supabase/server";
import type {
  AppDatabase,
  EventConfig,
  EventPhase,
  JudgeAssignment,
  JudgeScore,
  PeerBallot,
  Project,
  ProjectChecks,
  Role,
  RubricCriterion,
  User,
} from "./types";

function normalizeChecks(raw: ProjectChecks | null | undefined): ProjectChecks {
  const base = emptyChecks();
  if (!raw) return base;
  return {
    github: raw.github ?? base.github,
    submission: raw.submission ?? base.submission,
    website: raw.website ?? base.website,
    ci: raw.ci ?? base.ci,
  };
}

type EventRow = {
  id: string;
  name: string;
  slug: string;
  description: string;
  phase: EventPhase;
  participant_join_code: string;
  voter_join_code: string;
  judge_invite_code: string;
  organizer_join_code: string | null;
  peer_vote_limit: number;
  peer_vote_points: number;
  rubric: RubricCriterion[];
  owner_id: string | null;
  created_at: string;
  updated_at: string;
};

type ProfileRow = {
  id: string;
  name: string;
  email: string;
  role: Role;
  event_id: string | null;
  project_id: string | null;
};

type ProjectRow = {
  id: string;
  event_id: string;
  name: string;
  tagline: string;
  description: string;
  inspiration: string;
  how_we_built: string;
  challenges: string;
  accomplishments: string;
  whats_next: string;
  tags: string[] | null;
  built_with: string[] | null;
  github_url: string;
  website_url: string | null;
  video_url: string | null;
  image_url: string | null;
  image_urls: string[] | null;
  booth_number: string | null;
  devpost_url: string | null;
  member_names: string[] | null;
  member_ids: string[] | null;
  join_code: string;
  checks: ProjectChecks | null;
  vetoed: boolean;
  veto_reason: string | null;
  ai_flagged: boolean;
  ai_flag_note: string | null;
  created_at: string;
  updated_at: string;
};

function mapEvent(row: EventRow): EventConfig {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    phase: row.phase,
    participantJoinCode: row.participant_join_code,
    voterJoinCode: row.voter_join_code,
    judgeInviteCode: row.judge_invite_code,
    organizerJoinCode: row.organizer_join_code || "BHX-ORG",
    peerVoteLimit: row.peer_vote_limit,
    peerVotePoints: row.peer_vote_points,
    rubric: row.rubric ?? [],
    ownerId: row.owner_id ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapUser(row: ProfileRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    eventId: row.event_id ?? undefined,
    projectId: row.project_id ?? undefined,
  };
}

function mapProject(row: ProjectRow): Project {
  return {
    id: row.id,
    eventId: row.event_id,
    name: row.name,
    tagline: row.tagline ?? "",
    description: row.description ?? "",
    inspiration: row.inspiration ?? "",
    howWeBuilt: row.how_we_built ?? "",
    challenges: row.challenges ?? "",
    accomplishments: row.accomplishments ?? "",
    whatsNext: row.whats_next ?? "",
    tags: row.tags ?? [],
    builtWith: row.built_with ?? [],
    githubUrl: row.github_url ?? "",
    websiteUrl: row.website_url ?? undefined,
    videoUrl: row.video_url ?? undefined,
    imageUrl: row.image_url ?? undefined,
    imageUrls: row.image_urls ?? [],
    boothNumber: row.booth_number ?? undefined,
    memberNames: row.member_names ?? [],
    memberIds: row.member_ids ?? [],
    joinCode: row.join_code,
    checks: normalizeChecks(row.checks),
    vetoed: row.vetoed,
    vetoReason: row.veto_reason ?? undefined,
    aiFlagged: row.ai_flagged,
    aiFlagNote: row.ai_flag_note ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function readSupabaseDb(): Promise<AppDatabase> {
  const sb = createDataSupabase();
  const [
    eventsRes,
    profilesRes,
    projectsRes,
    ballotsRes,
    assignmentsRes,
    scoresRes,
  ] = await Promise.all([
    sb.from("events").select("*").order("created_at"),
    sb.from("profiles").select("*").order("created_at"),
    sb.from("projects").select("*").order("created_at"),
    sb.from("peer_ballots").select("*"),
    sb.from("judge_assignments").select("*"),
    sb.from("judge_scores").select("*"),
  ]);

  const firstError =
    eventsRes.error ||
    profilesRes.error ||
    projectsRes.error ||
    ballotsRes.error ||
    assignmentsRes.error ||
    scoresRes.error;
  if (firstError) {
    throw new Error(`Supabase read failed: ${firstError.message}`);
  }

  const events = ((eventsRes.data ?? []) as EventRow[]).map(mapEvent);
  const users = ((profilesRes.data ?? []) as ProfileRow[]).map(mapUser);
  const projects = ((projectsRes.data ?? []) as ProjectRow[]).map(mapProject);
  const peerBallots: PeerBallot[] = (ballotsRes.data ?? []).map(
    (row: {
      voter_id: string;
      event_id: string;
      project_ids: string[] | null;
      submitted_at: string;
    }) => ({
      voterId: row.voter_id,
      eventId: row.event_id,
      projectIds: row.project_ids ?? [],
      submittedAt: row.submitted_at,
    }),
  );
  const assignments: JudgeAssignment[] = (assignmentsRes.data ?? []).map(
    (row: { judge_id: string; project_id: string }) => ({
      judgeId: row.judge_id,
      projectId: row.project_id,
    }),
  );
  const judgeScores: JudgeScore[] = (scoresRes.data ?? []).map(
    (row: {
      judge_id: string;
      project_id: string;
      scores: Record<string, number>;
      notes: string | null;
      submitted_at: string;
    }) => ({
      judgeId: row.judge_id,
      projectId: row.project_id,
      scores: row.scores ?? {},
      notes: row.notes ?? undefined,
      submittedAt: row.submitted_at,
    }),
  );

  return { events, users, projects, peerBallots, assignments, judgeScores };
}

export async function writeSupabaseDb(db: AppDatabase): Promise<void> {
  const sb = createDataSupabase();

  // Events
  if (db.events.length) {
    const { error } = await sb.from("events").upsert(
      db.events.map((e) => ({
        id: e.id,
        name: e.name,
        slug: e.slug,
        description: e.description,
        phase: e.phase,
        participant_join_code: e.participantJoinCode,
        voter_join_code: e.voterJoinCode,
        judge_invite_code: e.judgeInviteCode,
        organizer_join_code: e.organizerJoinCode,
        peer_vote_limit: e.peerVoteLimit,
        peer_vote_points: e.peerVotePoints,
        rubric: e.rubric,
        owner_id: e.ownerId || null,
        created_at: e.createdAt,
        updated_at: e.updatedAt,
      })),
    );
    if (error) throw new Error(`events upsert: ${error.message}`);
  }

  // Profiles — only update role/event/project/name for existing; insert may fail without auth.users
  for (const u of db.users) {
    const { error } = await sb.from("profiles").upsert(
      {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        event_id: u.eventId ?? null,
        project_id: u.projectId ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    );
    if (error) {
      // Profile insert without auth.users fails — try update only
      const { error: updErr } = await sb
        .from("profiles")
        .update({
          name: u.name,
          role: u.role,
          event_id: u.eventId ?? null,
          project_id: u.projectId ?? null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", u.id);
      if (updErr) {
        console.warn(`profile sync skipped for ${u.email}: ${error.message}`);
      }
    }
  }

  // Projects
  if (db.projects.length) {
    const { error } = await sb.from("projects").upsert(
      db.projects.map((p) => ({
        id: p.id,
        event_id: p.eventId,
        name: p.name,
        tagline: p.tagline,
        description: p.description,
        inspiration: p.inspiration,
        how_we_built: p.howWeBuilt,
        challenges: p.challenges,
        accomplishments: p.accomplishments,
        whats_next: p.whatsNext,
        tags: p.tags,
        built_with: p.builtWith,
        github_url: p.githubUrl,
        website_url: p.websiteUrl ?? null,
        video_url: p.videoUrl ?? null,
        image_url: p.imageUrl ?? null,
        image_urls: p.imageUrls ?? [],
        booth_number: p.boothNumber ?? null,
        devpost_url: null,
        member_names: p.memberNames,
        member_ids: p.memberIds,
        join_code: p.joinCode,
        checks: p.checks,
        vetoed: p.vetoed,
        veto_reason: p.vetoReason ?? null,
        ai_flagged: p.aiFlagged,
        ai_flag_note: p.aiFlagNote ?? null,
        created_at: p.createdAt,
        updated_at: p.updatedAt,
      })),
    );
    if (error) throw new Error(`projects upsert: ${error.message}`);
  }

  // Sync ballots: replace all for known events
  const eventIds = db.events.map((e) => e.id);
  if (eventIds.length) {
    await sb.from("peer_ballots").delete().in("event_id", eventIds);
  }
  if (db.peerBallots.length) {
    const { error } = await sb.from("peer_ballots").insert(
      db.peerBallots.map((b) => ({
        voter_id: b.voterId,
        event_id: b.eventId,
        project_ids: b.projectIds,
        submitted_at: b.submittedAt,
      })),
    );
    if (error) throw new Error(`ballots insert: ${error.message}`);
  }

  // Assignments — full replace for known projects
  const projectIds = db.projects.map((p) => p.id);
  if (projectIds.length) {
    await sb.from("judge_assignments").delete().in("project_id", projectIds);
    await sb.from("judge_scores").delete().in("project_id", projectIds);
  }
  if (db.assignments.length) {
    const { error } = await sb.from("judge_assignments").insert(
      db.assignments.map((a) => ({
        judge_id: a.judgeId,
        project_id: a.projectId,
      })),
    );
    if (error) throw new Error(`assignments insert: ${error.message}`);
  }
  if (db.judgeScores.length) {
    const { error } = await sb.from("judge_scores").insert(
      db.judgeScores.map((s) => ({
        judge_id: s.judgeId,
        project_id: s.projectId,
        scores: s.scores,
        notes: s.notes ?? null,
        submitted_at: s.submittedAt,
      })),
    );
    if (error) throw new Error(`scores insert: ${error.message}`);
  }

  // Remove projects deleted from memory
  if (eventIds.length) {
    const { data: remoteProjects } = await sb
      .from("projects")
      .select("id")
      .in("event_id", eventIds);
    const keep = new Set(db.projects.map((p) => p.id));
    const toDelete = (remoteProjects ?? [])
      .map((r: { id: string }) => r.id)
      .filter((id: string) => !keep.has(id));
    if (toDelete.length) {
      await sb.from("projects").delete().in("id", toDelete);
    }
  }
}
