import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { setSessionCookie } from "@/lib/auth";
import { readDb, updateDb } from "@/lib/db";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    name?: string;
    email?: string;
  };

  const name = body.name?.trim();
  const email = body.email?.trim().toLowerCase();
  if (!name || !email || !email.includes("@")) {
    return NextResponse.json(
      { error: "Name and a valid email are required" },
      { status: 400 },
    );
  }

  const db = await readDb();
  const existing = db.users.find((u) => u.email.toLowerCase() === email);
  if (existing) {
    return NextResponse.json(
      {
        error:
          "An account with this email already exists. Use Sign in instead.",
      },
      { status: 409 },
    );
  }

  const user = {
    id: `user-${randomUUID().slice(0, 8)}`,
    name,
    email,
    role: "unassigned" as const,
  };

  await updateDb((draft) => {
    draft.users.push(user);
  });
  await setSessionCookie(user.id);

  return NextResponse.json({
    user,
    next: "Enter an event code to join as presenter, voter, or judge.",
  });
}
