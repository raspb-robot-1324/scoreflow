import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getSessionUser } from "@/lib/auth";
import { getEvent, getUserEvent, readDb, updateDb } from "@/lib/db";
import {
  canAccessEvent,
  denyEventAccess,
  denySubmissionMutation,
} from "@/lib/phase-access";
import { emptyChecks } from "@/lib/scoring";
import { runProjectChecks } from "@/lib/run-checks";
import { normalizeProjectInput } from "@/lib/project-fields";
import { sanitizeProjectsForViewer } from "@/lib/sanitize-project";
import type { Project } from "@/lib/types";

export async function GET() {
  const db = await readDb();
  const user = await getSessionUser();
  const event = user?.eventId
    ? getEvent(db, user.eventId)
    : getUserEvent(db, user ?? {});

  if (user && event && !canAccessEvent(event.phase, user)) {
    const denial = denyEventAccess(event.phase, user);
    if (!denial.ok) {
      return NextResponse.json(
        { error: denial.error, phase: event.phase },
        { status: denial.status },
      );
    }
  }

  const eventId = event?.id;
  const projects = eventId
    ? db.projects.filter((p) => p.eventId === eventId)
    : db.projects;
  return NextResponse.json({
    projects: sanitizeProjectsForViewer(projects, user),
    users: db.users,
    me: user,
    event: event ?? null,
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  if (user.role !== "participant") {
    return NextResponse.json(
      {
        error:
          "Only the presenting track can create projects. Voters and judges use different codes.",
      },
      { status: 403 },
    );
  }
  if (!user.eventId) {
    return NextResponse.json(
      { error: "Join an event with the presenter code first" },
      { status: 400 },
    );
  }

  const body = normalizeProjectInput(await request.json());
  if (!body.name || !body.githubUrl) {
    return NextResponse.json(
      { error: "Title and GitHub URL are required" },
      { status: 400 },
    );
  }

  const db = await readDb();
  const event = getEvent(db, user.eventId);
  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }
  const mutation = denySubmissionMutation(event.phase, user);
  if (!mutation.ok) {
    return NextResponse.json(
      { error: mutation.error },
      { status: mutation.status },
    );
  }
  if (user.projectId) {
    return NextResponse.json(
      { error: "You already belong to a project" },
      { status: 400 },
    );
  }

  const draftFields = {
    ...body,
    memberIds: [user.id],
  };
  const checks = await runProjectChecks(draftFields);

  const project: Project = {
    id: `project-${randomUUID().slice(0, 8)}`,
    eventId: event.id,
    ...body,
    imageUrls: body.imageUrls ?? [],
    boothNumber: body.boothNumber,
    memberIds: [user.id],
    joinCode: `TEAM${randomUUID().slice(0, 4).toUpperCase()}`,
    checks: checks ?? emptyChecks(),
    vetoed: false,
    aiFlagged: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  await updateDb((draft) => {
    draft.projects.push(project);
    const u = draft.users.find((x) => x.id === user.id);
    if (u) u.projectId = project.id;
  });

  return NextResponse.json({ project });
}
