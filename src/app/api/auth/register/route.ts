import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { setSessionCookie } from "@/lib/auth";
import { readDb, updateDb, usingSupabase } from "@/lib/db";
import { createDataSupabase } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    name?: string;
    email?: string;
    password?: string;
  };

  const name = body.name?.trim();
  const email = body.email?.trim().toLowerCase();
  const password = body.password?.trim();
  if (!name || !email || !email.includes("@")) {
    return NextResponse.json(
      { error: "Name and a valid email are required" },
      { status: 400 },
    );
  }

  if (usingSupabase()) {
    if (!password || password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters when using Supabase." },
        { status: 400 },
      );
    }
    const sb = createDataSupabase();
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { name } },
    });
    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message || "Could not create account" },
        { status: 400 },
      );
    }
    await sb
      .from("profiles")
      .update({ name, email, role: "unassigned" })
      .eq("id", data.user.id);

    await setSessionCookie(data.user.id);
    return NextResponse.json({
      user: {
        id: data.user.id,
        name,
        email,
        role: "unassigned" as const,
      },
      next: "Enter an event code to join as presenter, voter, or judge.",
      backend: "supabase",
    });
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
    backend: "local",
  });
}
