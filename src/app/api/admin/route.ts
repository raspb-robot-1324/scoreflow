import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getSessionUser, isTrueAdmin } from "@/lib/auth";
import { getEvent, getUserEvent, readDb, updateDb } from "@/lib/db";
import {
  buildLeaderboard,
  buildOrganizerChecklist,
  defaultRubric,
} from "@/lib/scoring";
import type { EventPhase, RubricCriterion } from "@/lib/types";

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Sign in required" }, { status: 401 }),
    };
  }
  if (!isTrueAdmin(user) || user.viewAs) {
    return {
      error: NextResponse.json(
        {
          error: user.viewAs
            ? "Exit View as first (use the Admin button in the amber bar)."
            : "Admins only",
        },
        { status: 403 },
      ),
    };
  }
  return { user };
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const db = await readDb();
  const event = getUserEvent(db, auth.user!) ?? db.events[0];
  if (!event) {
    return NextResponse.json({
      event: null,
      events: [],
      users: db.users,
      projects: [],
      assignments: [],
      judgeScores: [],
      peerBallots: [],
      leaderboard: [],
      checklist: null,
    });
  }

  const projects = db.projects.filter((p) => p.eventId === event.id);
  const projectIds = new Set(projects.map((p) => p.id));
  return NextResponse.json({
    event,
    events: db.events,
    users: db.users.filter(
      (u) => u.eventId === event.id || u.role === "admin",
    ),
    projects,
    assignments: db.assignments.filter((a) => projectIds.has(a.projectId)),
    judgeScores: db.judgeScores.filter((s) => projectIds.has(s.projectId)),
    peerBallots: db.peerBallots.filter((b) => b.eventId === event.id),
    leaderboard: buildLeaderboard(db, event.id),
    checklist: buildOrganizerChecklist(db, event.id),
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = (await request.json()) as {
    action?: string;
    eventId?: string;
    phase?: EventPhase;
    rubric?: RubricCriterion[];
    judgeId?: string;
    projectId?: string;
    reason?: string;
    note?: string;
    userId?: string;
    boothNumber?: string | null;
    role?: "participant" | "voter" | "judge" | "admin" | "unassigned";
  };

  const db = await readDb();
  const eventId =
    body.eventId ||
    auth.user!.eventId ||
    getUserEvent(db, auth.user!)?.id ||
    db.events[0]?.id;

  if (!eventId || !getEvent(db, eventId)) {
    return NextResponse.json(
      { error: "Create an event first" },
      { status: 400 },
    );
  }

  if (body.action === "setPhase") {
    if (!body.phase) {
      return NextResponse.json({ error: "phase required" }, { status: 400 });
    }
    const next = await updateDb((draft) => {
      const event = draft.events.find((e) => e.id === eventId);
      if (event) {
        event.phase = body.phase!;
        event.updatedAt = new Date().toISOString();
      }
    });
    return NextResponse.json({ event: getEvent(next, eventId) });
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
      const event = draft.events.find((e) => e.id === eventId);
      if (!event) return;
      event.rubric = body.rubric!.map((c) => ({
        id: c.id || `crit-${randomUUID().slice(0, 6)}`,
        name: c.name.trim(),
        description: c.description?.trim() || "",
        maxScore: Number(c.maxScore),
        weight: Number(c.weight),
      }));
      event.updatedAt = new Date().toISOString();
    });
    return NextResponse.json({ event: getEvent(next, eventId) });
  }

  if (body.action === "resetRubric") {
    const next = await updateDb((draft) => {
      const event = draft.events.find((e) => e.id === eventId);
      if (!event) return;
      event.rubric = defaultRubric();
      event.updatedAt = new Date().toISOString();
    });
    return NextResponse.json({ event: getEvent(next, eventId) });
  }

  if (body.action === "assignJudge" || body.action === "unassignJudge") {
    if (!body.judgeId || !body.projectId) {
      return NextResponse.json(
        { error: "judgeId and projectId required" },
        { status: 400 },
      );
    }
    const judge = db.users.find((u) => u.id === body.judgeId);
    if (
      body.action === "assignJudge" &&
      (!judge || (judge.role !== "judge" && judge.role !== "admin"))
    ) {
      return NextResponse.json({ error: "Invalid judge" }, { status: 400 });
    }
    const next = await updateDb((draft) => {
      if (body.action === "assignJudge") {
        const exists = draft.assignments.some(
          (a) => a.judgeId === body.judgeId && a.projectId === body.projectId,
        );
        if (!exists) {
          draft.assignments.push({
            judgeId: body.judgeId!,
            projectId: body.projectId!,
          });
        }
      } else {
        draft.assignments = draft.assignments.filter(
          (a) =>
            !(a.judgeId === body.judgeId && a.projectId === body.projectId),
        );
      }
    });
    return NextResponse.json({ assignments: next.assignments });
  }

  if (body.action === "veto" || body.action === "clearVeto") {
    if (!body.projectId) {
      return NextResponse.json({ error: "projectId required" }, { status: 400 });
    }
    const next = await updateDb((draft) => {
      const p = draft.projects.find((x) => x.id === body.projectId);
      if (!p) return;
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
    const next = await updateDb((draft) => {
      const p = draft.projects.find((x) => x.id === body.projectId);
      if (!p) return;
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

  if (body.action === "setBooth") {
    if (!body.projectId) {
      return NextResponse.json({ error: "projectId required" }, { status: 400 });
    }
    const booth = body.boothNumber?.trim() || undefined;
    const target = db.projects.find((x) => x.id === body.projectId);
    if (!target) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    if (booth) {
      const clash = db.projects.find(
        (x) =>
          x.eventId === eventId &&
          x.id !== target.id &&
          x.boothNumber?.toLowerCase() === booth.toLowerCase(),
      );
      if (clash) {
        return NextResponse.json(
          { error: `Booth ${booth} already used by ${clash.name}` },
          { status: 409 },
        );
      }
    }
    const next = await updateDb((draft) => {
      const p = draft.projects.find((x) => x.id === body.projectId);
      if (!p) return;
      p.boothNumber = booth;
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
    const next = await updateDb((draft) => {
      const u = draft.users.find((x) => x.id === body.userId);
      if (!u) return;
      u.role = body.role!;
      if (body.role !== "participant") u.projectId = undefined;
    });
    return NextResponse.json({
      user: next.users.find((u) => u.id === body.userId),
    });
  }

  if (body.action === "switchEvent") {
    if (!body.eventId) {
      return NextResponse.json({ error: "eventId required" }, { status: 400 });
    }
    const next = await updateDb((draft) => {
      const u = draft.users.find((x) => x.id === auth.user!.id);
      if (u) u.eventId = body.eventId;
    });
    return NextResponse.json({
      user: next.users.find((u) => u.id === auth.user!.id),
      event: getEvent(next, body.eventId),
    });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
