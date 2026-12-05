import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getSessionUser } from "@/lib/auth";
import { readDb, updateDb } from "@/lib/db";
import { emptyChecks } from "@/lib/scoring";
import { runProjectChecks } from "@/lib/run-checks";
import { normalizeProjectInput } from "@/lib/project-fields";
import type { Project } from "@/lib/types";

export async function GET() {
  const db = await readDb();
  const user = await getSessionUser();
  return NextResponse.json({
    projects: db.projects,
    users: db.users,
    me: user,
    event: db.event,
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  if (user.role !== "participant" && user.role !== "admin") {
    return NextResponse.json(
      { error: "Only participants can create projects" },
      { status: 403 },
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
  if (db.event.phase !== "submission" && user.role !== "admin") {
    return NextResponse.json(
      { error: "Submissions are closed" },
      { status: 400 },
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
    ...body,
    memberIds: [user.id],
    joinCode: `BHX${randomUUID().slice(0, 4).toUpperCase()}`,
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
