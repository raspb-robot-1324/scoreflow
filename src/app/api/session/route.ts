import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  getSessionUser,
  setSessionCookie,
} from "@/lib/auth";
import { getUser, getUserEvent, readDb, resetDb, usingSupabase } from "@/lib/db";
import { buildOrganizerChecklist } from "@/lib/scoring";

export async function GET() {
  const user = await getSessionUser();
  const db = await readDb();
  const event = user ? getUserEvent(db, user) : db.events[0];
  return NextResponse.json({
    user,
    backend: usingSupabase() ? "supabase" : "local",
    event: event ?? null,
    events: db.events.map((e) => ({
      id: e.id,
      name: e.name,
      slug: e.slug,
      phase: e.phase,
    })),
    checklist: event ? buildOrganizerChecklist(db, event.id) : null,
    demoUsers: db.users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      eventId: u.eventId,
      projectId: u.projectId,
    })),
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    userId?: string;
    action?: "login" | "logout" | "reset";
  };

  if (body.action === "reset") {
    await resetDb();
    await clearSessionCookie();
    return NextResponse.json({ ok: true, reset: true });
  }

  if (body.action === "logout") {
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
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

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      eventId: user.eventId,
      projectId: user.projectId,
    },
  });
}
