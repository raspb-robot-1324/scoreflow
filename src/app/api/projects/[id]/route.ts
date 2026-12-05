import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getProject, readDb, updateDb } from "@/lib/db";
import { runProjectChecks } from "@/lib/run-checks";
import { normalizeProjectInput } from "@/lib/project-fields";
import { sanitizeProjectForViewer } from "@/lib/sanitize-project";
import { canSeeModeration } from "@/lib/visibility";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const user = await getSessionUser();
  const db = await readDb();
  const project = getProject(db, id);
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const members = db.users.filter((u) => project.memberIds.includes(u.id));
  const showModeration = canSeeModeration(user);
  const assignments = showModeration
    ? db.assignments.filter((a) => a.projectId === id)
    : [];
  const judgeScores = showModeration
    ? db.judgeScores.filter((s) => s.projectId === id)
    : [];
  return NextResponse.json({
    project: sanitizeProjectForViewer(project, user),
    members,
    assignments,
    judgeScores,
    event: db.events.find((e) => e.id === project.eventId) ?? null,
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

  const raw = await request.json();
  const body = normalizeProjectInput(raw);
  const revalidate = Boolean(raw.revalidate);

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
  const event = db.events.find((e) => e.id === project.eventId);
  if (!isAdmin && event?.phase !== "submission") {
    return NextResponse.json(
      { error: "Projects can only be edited during submission" },
      { status: 400 },
    );
  }

  const merged = {
    name: raw.name !== undefined ? body.name : project.name,
    tagline: raw.tagline !== undefined ? body.tagline : project.tagline,
    description:
      raw.description !== undefined ? body.description : project.description,
    inspiration:
      raw.inspiration !== undefined ? body.inspiration : project.inspiration,
    howWeBuilt:
      raw.howWeBuilt !== undefined ? body.howWeBuilt : project.howWeBuilt,
    challenges:
      raw.challenges !== undefined ? body.challenges : project.challenges,
    accomplishments:
      raw.accomplishments !== undefined
        ? body.accomplishments
        : project.accomplishments,
    whatsNext: raw.whatsNext !== undefined ? body.whatsNext : project.whatsNext,
    tags: raw.tags !== undefined ? body.tags : project.tags,
    builtWith: raw.builtWith !== undefined ? body.builtWith : project.builtWith,
    githubUrl: raw.githubUrl !== undefined ? body.githubUrl : project.githubUrl,
    websiteUrl:
      raw.websiteUrl !== undefined ? body.websiteUrl : project.websiteUrl,
    videoUrl: raw.videoUrl !== undefined ? body.videoUrl : project.videoUrl,
    imageUrl: raw.imageUrl !== undefined ? body.imageUrl : project.imageUrl,
    imageUrls:
      raw.imageUrls !== undefined ? body.imageUrls : (project.imageUrls ?? []),
    boothNumber:
      raw.boothNumber !== undefined ? body.boothNumber : project.boothNumber,
    devpostUrl:
      raw.devpostUrl !== undefined ? body.devpostUrl : project.devpostUrl,
    memberNames:
      raw.memberNames !== undefined ? body.memberNames : project.memberNames,
    memberIds: project.memberIds,
  };

  const shouldRevalidate =
    revalidate ||
    merged.githubUrl !== project.githubUrl ||
    merged.websiteUrl !== project.websiteUrl ||
    merged.devpostUrl !== project.devpostUrl ||
    merged.name !== project.name ||
    merged.description !== project.description ||
    merged.inspiration !== project.inspiration ||
    merged.howWeBuilt !== project.howWeBuilt ||
    JSON.stringify(merged.tags) !== JSON.stringify(project.tags) ||
    JSON.stringify(merged.builtWith) !== JSON.stringify(project.builtWith);

  const checks = shouldRevalidate
    ? await runProjectChecks(merged)
    : project.checks;

  const updated = await updateDb((draft) => {
    const p = draft.projects.find((x) => x.id === id);
    if (!p) return;
    Object.assign(p, merged, {
      checks,
      updatedAt: new Date().toISOString(),
    });
  });

  return NextResponse.json({ project: getProject(updated, id) });
}
