import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getProject, readDb, updateDb } from "@/lib/db";
import { runProjectChecks } from "@/lib/run-checks";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const db = await readDb();
  const project = getProject(db, id);
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const members = db.users.filter((u) => project.memberIds.includes(u.id));
  const assignments = db.assignments.filter((a) => a.projectId === id);
  const judgeScores = db.judgeScores.filter((s) => s.projectId === id);
  return NextResponse.json({
    project,
    members,
    assignments,
    judgeScores,
    event: db.event,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = (await request.json()) as {
    name?: string;
    tagline?: string;
    description?: string;
    githubUrl?: string;
    devpostUrl?: string;
    websiteUrl?: string | null;
    revalidate?: boolean;
  };

  const db = await readDb();
  const project = getProject(db, id);
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isMember = project.memberIds.includes(user.id);
  const isAdmin = user.role === "admin";
  if (!isMember && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!isAdmin && db.event.phase !== "submission") {
    return NextResponse.json(
      { error: "Projects can only be edited during submission" },
      { status: 400 },
    );
  }

  const nextGithub = body.githubUrl?.trim() ?? project.githubUrl;
  const nextDevpost = body.devpostUrl?.trim() ?? project.devpostUrl;
  const nextWebsite =
    body.websiteUrl === null
      ? undefined
      : (body.websiteUrl?.trim() ?? project.websiteUrl);

  const shouldRevalidate =
    body.revalidate ||
    nextGithub !== project.githubUrl ||
    nextDevpost !== project.devpostUrl ||
    nextWebsite !== project.websiteUrl;

  const checks = shouldRevalidate
    ? await runProjectChecks({
        githubUrl: nextGithub,
        devpostUrl: nextDevpost,
        websiteUrl: nextWebsite,
      })
    : project.checks;

  const updated = await updateDb((draft) => {
    const p = draft.projects.find((x) => x.id === id);
    if (!p) return;
    if (body.name !== undefined) p.name = body.name.trim();
    if (body.tagline !== undefined) p.tagline = body.tagline.trim();
    if (body.description !== undefined) p.description = body.description.trim();
    p.githubUrl = nextGithub;
    p.devpostUrl = nextDevpost;
    p.websiteUrl = nextWebsite;
    p.checks = checks;
    p.updatedAt = new Date().toISOString();
  });

  return NextResponse.json({ project: getProject(updated, id) });
}
