import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getSessionUser } from "@/lib/auth";
import { readDb, updateDb } from "@/lib/db";
import { buildLeaderboard, defaultRubric } from "@/lib/scoring";
import type { EventPhase, RubricCriterion } from "@/lib/types";

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Sign in required" }, { status: 401 }),
    };
  }
  if (user.role !== "admin") {
    return {
      error: NextResponse.json({ error: "Admins only" }, { status: 403 }),
    };
  }
  return { user };
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const db = await readDb();
  return NextResponse.json({
    event: db.event,
    users: db.users,
    projects: db.projects,
    assignments: db.assignments,
    judgeScores: db.judgeScores,
    peerBallots: db.peerBallots,
    leaderboard: buildLeaderboard(db),
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = (await request.json()) as {
    action?: string;
    phase?: EventPhase;
    rubric?: RubricCriterion[];
    judgeId?: string;
    projectId?: string;
    reason?: string;
    note?: string;
    userId?: string;
    role?: "participant" | "judge" | "admin";
  };

  const db = await readDb();

  if (body.action === "setPhase") {
    if (!body.phase) {
      return NextResponse.json({ error: "phase required" }, { status: 400 });
    }
    const next = await updateDb((draft) => {
      draft.event.phase = body.phase!;
    });
    return NextResponse.json({ event: next.event });
  }

  if (body.action === "setRubric") {
    if (!body.rubric?.length) {
      return NextResponse.json({ error: "rubric required" }, { status: 400 });
    }
    for (const c of body.rubric) {
      if (!c.name?.trim() || !(c.maxScore > 0) || !(c.weight > 0)) {
        return NextResponse.json(
          { error: "Each criterion needs name, maxScore > 0, weight > 0" },
          { status: 400 },
        );
      }
    }
    const next = await updateDb((draft) => {
      draft.event.rubric = body.rubric!.map((c) => ({
        id: c.id || `crit-${randomUUID().slice(0, 6)}`,
        name: c.name.trim(),
        description: c.description?.trim() || "",
        maxScore: Number(c.maxScore),
        weight: Number(c.weight),
      }));
    });
    return NextResponse.json({ event: next.event });
  }

  if (body.action === "resetRubric") {
    const next = await updateDb((draft) => {
      draft.event.rubric = defaultRubric();
    });
    return NextResponse.json({ event: next.event });
  }

  if (body.action === "assignJudge") {
    if (!body.judgeId || !body.projectId) {
      return NextResponse.json(
        { error: "judgeId and projectId required" },
        { status: 400 },
      );
    }
    const judge = db.users.find((u) => u.id === body.judgeId);
    if (!judge || (judge.role !== "judge" && judge.role !== "admin")) {
      return NextResponse.json({ error: "Invalid judge" }, { status: 400 });
    }
    if (!db.projects.some((p) => p.id === body.projectId)) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const next = await updateDb((draft) => {
      const exists = draft.assignments.some(
        (a) => a.judgeId === body.judgeId && a.projectId === body.projectId,
      );
      if (!exists) {
        draft.assignments.push({
          judgeId: body.judgeId!,
          projectId: body.projectId!,
        });
      }
    });
    return NextResponse.json({ assignments: next.assignments });
  }

  if (body.action === "unassignJudge") {
    if (!body.judgeId || !body.projectId) {
      return NextResponse.json(
        { error: "judgeId and projectId required" },
        { status: 400 },
      );
    }
    const next = await updateDb((draft) => {
      draft.assignments = draft.assignments.filter(
        (a) => !(a.judgeId === body.judgeId && a.projectId === body.projectId),
      );
    });
    return NextResponse.json({ assignments: next.assignments });
  }

  if (body.action === "veto" || body.action === "clearVeto") {
    if (!body.projectId) {
      return NextResponse.json({ error: "projectId required" }, { status: 400 });
    }
    if (!db.projects.some((p) => p.id === body.projectId)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const next = await updateDb((draft) => {
      const p = draft.projects.find((x) => x.id === body.projectId)!;
      if (body.action === "veto") {
        p.vetoed = true;
        p.vetoReason = body.reason?.trim() || "Vetoed by organizers";
      } else {
        p.vetoed = false;
        p.vetoReason = undefined;
      }
      p.updatedAt = new Date().toISOString();
    });
    return NextResponse.json({
      project: next.projects.find((p) => p.id === body.projectId),
    });
  }

  if (body.action === "flagAi" || body.action === "clearAiFlag") {
    if (!body.projectId) {
      return NextResponse.json({ error: "projectId required" }, { status: 400 });
    }
    if (!db.projects.some((p) => p.id === body.projectId)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const next = await updateDb((draft) => {
      const p = draft.projects.find((x) => x.id === body.projectId)!;
      if (body.action === "flagAi") {
        p.aiFlagged = true;
        p.aiFlagNote = body.note?.trim() || "Flagged for excessive AI usage";
      } else {
        p.aiFlagged = false;
        p.aiFlagNote = undefined;
      }
      p.updatedAt = new Date().toISOString();
    });
    return NextResponse.json({
      project: next.projects.find((p) => p.id === body.projectId),
    });
  }

  if (body.action === "promoteUser") {
    if (!body.userId || !body.role) {
      return NextResponse.json(
        { error: "userId and role required" },
        { status: 400 },
      );
    }
    if (!db.users.some((u) => u.id === body.userId)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const next = await updateDb((draft) => {
      const u = draft.users.find((x) => x.id === body.userId)!;
      u.role = body.role!;
    });
    return NextResponse.json({
      user: next.users.find((u) => u.id === body.userId),
    });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
