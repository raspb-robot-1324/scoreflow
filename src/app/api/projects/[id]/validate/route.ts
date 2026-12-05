import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getProject, readDb, updateDb } from "@/lib/db";
import { runProjectChecks } from "@/lib/run-checks";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const db = await readDb();
  const existing = getProject(db, id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isMember = existing.memberIds.includes(user.id);
  if (!isMember && user.role !== "admin" && user.role !== "judge") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const checks = await runProjectChecks({
    githubUrl: existing.githubUrl,
    devpostUrl: existing.devpostUrl,
    websiteUrl: existing.websiteUrl,
  });

  const updated = await updateDb((draft) => {
    const project = draft.projects.find((p) => p.id === id);
    if (!project) return;
    project.checks = checks;
    project.updatedAt = new Date().toISOString();
  });

  return NextResponse.json({
    project: getProject(updated, id),
    checks,
  });
}
