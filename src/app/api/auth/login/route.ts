import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { readDb } from "@/lib/db";

/** Passwordless demo login by email (local / hackathon Wi‑Fi friendly). */
export async function POST(request: Request) {
  const body = (await request.json()) as { email?: string };
  const email = body.email?.trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ error: "Email required" }, { status: 400 });
  }

  const db = await readDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    return NextResponse.json(
      { error: "No account found. Create one first." },
      { status: 404 },
    );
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
