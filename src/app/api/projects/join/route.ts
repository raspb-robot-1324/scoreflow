import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { normalizeCode } from "@/lib/codes";
import { getEvent, getProject, readDb, updateDb } from "@/lib/db";
import { denySubmissionMutation } from "@/lib/phase-access";

/** Presenters join an existing team with the project join code. */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  if (user.role !== "participant") {
    return NextResponse.json(
      { error: "Only the presenting track can join project teams" },
      { status: 403 },
    );
  }
  if (user.projectId) {
    return NextResponse.json(
      { error: "You already belong to a project" },
      { status: 400 },
    );
  }
  if (!user.eventId) {
    return NextResponse.json(
      { error: "Join the event with a presenter code first" },
      { status: 400 },
    );
  }

  const body = (await request.json()) as { joinCode?: string };
  const code = normalizeCode(body.joinCode || "");
  if (!code) {
    return NextResponse.json({ error: "joinCode required" }, { status: 400 });
  }

  const db = await readDb();
  const event = getEvent(db, user.eventId);
  const mutation = denySubmissionMutation(event?.phase, user);
  if (!mutation.ok) {
    return NextResponse.json(
      { error: mutation.error },
      { status: mutation.status },
    );
  }
  const project = db.projects.find(
    (p) =>
      p.eventId === user.eventId && normalizeCode(p.joinCode) === code,
  );
  if (!project) {
    return NextResponse.json(
      { error: "No project found with that team join code" },
      { status: 404 },
    );
  }

  const updated = await updateDb((draft) => {
    const p = draft.projects.find((x) => x.id === project.id);
    const u = draft.users.find((x) => x.id === user.id);
    if (!p || !u) return;
    if (!p.memberIds.includes(user.id)) p.memberIds.push(user.id);
    u.projectId = p.id;
    p.updatedAt = new Date().toISOString();
  });

  return NextResponse.json({ project: getProject(updated, project.id) });
}
