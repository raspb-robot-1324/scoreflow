import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  getSessionUser,
  isTrueAdmin,
  setSessionCookie,
  setViewAsCookie,
} from "@/lib/auth";
import { isDemoEnabled } from "@/lib/demo";
import { getUser, getUserEvent, readDb, resetDb, usingSupabase } from "@/lib/db";
import { buildOrganizerChecklist } from "@/lib/scoring";
import type { Role } from "@/lib/types";

export async function GET() {
  const user = await getSessionUser();
  const db = await readDb();
  const event = user ? getUserEvent(db, user) : db.events[0];
  const demo = isDemoEnabled();
  const project = user
    ? (user.projectId
        ? db.projects.find((p) => p.id === user.projectId)
        : undefined) ??
      db.projects.find((p) => p.memberIds.includes(user.id)) ??
      null
    : null;
  return NextResponse.json({
    user,
    backend: usingSupabase() ? "supabase" : "local",
    demo,
    event: event ?? null,
    events: db.events.map((e) => ({
      id: e.id,
      name: e.name,
      slug: e.slug,
      phase: e.phase,
    })),
    project: project
      ? {
          id: project.id,
          name: project.name,
          boothNumber: project.boothNumber ?? null,
        }
      : null,
    checklist: event ? buildOrganizerChecklist(db, event.id) : null,
    demoUsers: demo
      ? db.users.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          eventId: u.eventId,
          projectId: u.projectId,
        }))
      : [],
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    userId?: string;
    action?: "login" | "logout" | "reset" | "viewAs";
    role?: Role | null;
  };

  if (body.action === "viewAs") {
    const user = await getSessionUser();
    if (!isTrueAdmin(user)) {
      return NextResponse.json({ error: "Admins only" }, { status: 403 });
    }
    const next =
      body.role === null || body.role === undefined
        ? null
        : body.role === "participant" ||
            body.role === "voter" ||
            body.role === "judge"
          ? body.role
          : null;
    if (body.role && !next) {
      return NextResponse.json(
        { error: "role must be participant, voter, judge, or null" },
        { status: 400 },
      );
    }
    await setViewAsCookie(next);
    const refreshed = await getSessionUser();
    return NextResponse.json({ user: refreshed, viewAs: next });
  }

  if (body.action === "reset") {
    if (!isDemoEnabled()) {
      return NextResponse.json(
        { error: "Demo reset is disabled for the live event." },
        { status: 403 },
      );
    }
    await resetDb();
    await clearSessionCookie();
    return NextResponse.json({ ok: true, reset: true });
  }

  if (body.action === "logout") {
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  }

  if (!isDemoEnabled()) {
    return NextResponse.json(
      { error: "Demo persona login is disabled. Sign in with email." },
      { status: 403 },
    );
  }

  if (!body.userId) {
    return NextResponse.json({ error: "userId required" }, { status: 400 });
  }

  const db = await readDb();
  const user = getUser(db, body.userId);
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  await setSessionCookie(user.id);
  await setViewAsCookie(null);

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      trueRole: user.role,
      eventId: user.eventId,
      projectId: user.projectId,
    },
  });
}
