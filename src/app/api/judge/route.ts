import { NextResponse } from "next/server";
import { getSessionUser, isTrueAdmin } from "@/lib/auth";
import { getUserEvent, readDb, updateDb } from "@/lib/db";
import {
  canAccessEvent,
  denyEventAccess,
  denyJudging,
} from "@/lib/phase-access";
import { computeJudgeScore } from "@/lib/scoring";

function canActAsJudge(user: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>) {
  return user.role === "judge" || user.role === "admin";
}

/** True admin previewing judge sees every project (same as admin judge desk). */
function seesAllProjects(
  user: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>,
) {
  return user.role === "admin" || (isTrueAdmin(user) && user.viewAs === "judge");
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  if (!canActAsJudge(user)) {
    return NextResponse.json({ error: "Judges only" }, { status: 403 });
  }

  const db = await readDb();
  const event = getUserEvent(db, user);
  if (event && !canAccessEvent(event.phase, user)) {
    const denial = denyEventAccess(event.phase, user);
    if (!denial.ok) {
      return NextResponse.json(
        { error: denial.error, phase: event.phase },
        { status: denial.status },
      );
    }
  }
  const eventProjects = event
    ? db.projects.filter((p) => p.eventId === event.id)
    : [];
  const assignedIds = seesAllProjects(user)
    ? eventProjects.map((p) => p.id)
    : db.assignments
        .filter((a) => a.judgeId === user.id)
        .map((a) => a.projectId);

  const projects = eventProjects.filter((p) => assignedIds.includes(p.id));
  const scores = db.judgeScores.filter(
    (s) =>
      (seesAllProjects(user) || s.judgeId === user.id) &&
      assignedIds.includes(s.projectId),
  );

  return NextResponse.json({
    projects,
    scores,
    rubric: event?.rubric ?? [],
    assignments: db.assignments.filter((a) => assignedIds.includes(a.projectId)),
    event: event ?? null,
    preview: Boolean(user.viewAs),
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  if (!canActAsJudge(user)) {
    return NextResponse.json({ error: "Judges only" }, { status: 403 });
  }

  const body = (await request.json()) as {
    projectId?: string;
    scores?: Record<string, number>;
    notes?: string;
  };

  if (!body.projectId || !body.scores) {
    return NextResponse.json(
      { error: "projectId and scores are required" },
      { status: 400 },
    );
  }

  const db = await readDb();
  const project = db.projects.find((p) => p.id === body.projectId);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  const event = db.events.find((e) => e.id === project.eventId);
  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }
  const judgeGate = denyJudging(event.phase, user);
  if (!judgeGate.ok) {
    return NextResponse.json(
      { error: judgeGate.error },
      { status: judgeGate.status },
    );
  }
  if (project.vetoed) {
    return NextResponse.json(
      { error: "Project has been vetoed" },
      { status: 400 },
    );
  }

  const assigned =
    seesAllProjects(user) ||
    db.assignments.some(
      (a) => a.judgeId === user.id && a.projectId === body.projectId,
    );
  if (!assigned) {
    return NextResponse.json(
      { error: "You are not assigned to this project" },
      { status: 403 },
    );
  }

  for (const criterion of event.rubric) {
    const value = body.scores[criterion.id];
    if (typeof value !== "number" || Number.isNaN(value)) {
      return NextResponse.json(
        { error: `Missing score for ${criterion.name}` },
        { status: 400 },
      );
    }
    if (value < 0 || value > criterion.maxScore) {
      return NextResponse.json(
        {
          error: `${criterion.name} must be between 0 and ${criterion.maxScore}`,
        },
        { status: 400 },
      );
    }
  }

  const total = computeJudgeScore(body.scores, event.rubric);

  await updateDb((draft) => {
    draft.judgeScores = draft.judgeScores.filter(
      (s) => !(s.judgeId === user.id && s.projectId === body.projectId),
    );
    draft.judgeScores.push({
      judgeId: user.id,
      projectId: body.projectId!,
      scores: body.scores!,
      notes: body.notes?.trim(),
      submittedAt: new Date().toISOString(),
    });
  });

  return NextResponse.json({ ok: true, total });
}
