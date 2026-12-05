import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, getSessionUser } from "@/lib/auth";
import { getUser, readDb, resetDb } from "@/lib/db";

export async function GET() {
  const user = await getSessionUser();
  const db = await readDb();
  return NextResponse.json({
    user,
    event: db.event,
    demoUsers: db.users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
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
    const jar = await cookies();
    jar.delete(SESSION_COOKIE);
    return NextResponse.json({ ok: true, reset: true });
  }

  if (body.action === "logout") {
    const jar = await cookies();
    jar.delete(SESSION_COOKIE);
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

  const jar = await cookies();
  jar.set(SESSION_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      projectId: user.projectId,
    },
  });
}
