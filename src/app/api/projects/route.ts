import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getSessionUser } from "@/lib/auth";
import { readDb, updateDb } from "@/lib/db";
import { emptyChecks } from "@/lib/scoring";
import { runProjectChecks } from "@/lib/run-checks";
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

  const body = (await request.json()) as {
    name?: string;
    tagline?: string;
    description?: string;
    githubUrl?: string;
    devpostUrl?: string;
    websiteUrl?: string;
  };

  if (!body.name?.trim() || !body.githubUrl?.trim() || !body.devpostUrl?.trim()) {
    return NextResponse.json(
      { error: "Name, GitHub URL, and Devpost URL are required" },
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

  const checks = await runProjectChecks({
    githubUrl: body.githubUrl,
    devpostUrl: body.devpostUrl,
    websiteUrl: body.websiteUrl,
  });

  const project: Project = {
    id: `project-${randomUUID().slice(0, 8)}`,
    name: body.name.trim(),
    tagline: body.tagline?.trim() || "",
    description: body.description?.trim() || "",
    githubUrl: body.githubUrl.trim(),
    devpostUrl: body.devpostUrl.trim(),
    websiteUrl: body.websiteUrl?.trim() || undefined,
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
