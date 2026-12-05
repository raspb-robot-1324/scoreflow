import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { setSessionCookie } from "@/lib/auth";
import { getOrganizerBootstrapEmail } from "@/lib/demo";
import { readDb, updateDb, usingSupabase } from "@/lib/db";
import { createDataSupabase } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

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

  const bootstrapEmail = getOrganizerBootstrapEmail();
  const isOrganizer = Boolean(bootstrapEmail && email === bootstrapEmail);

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

    let role: Role = "unassigned";
    let eventId: string | undefined;
    if (isOrganizer) {
      role = "admin";
      const { data: events } = await sb
        .from("events")
        .select("id")
        .order("created_at", { ascending: true })
        .limit(1);
      eventId = events?.[0]?.id;
    }

    await sb
      .from("profiles")
      .update({
        name,
        email,
        role,
        event_id: eventId ?? null,
      })
      .eq("id", data.user.id);

    await setSessionCookie(data.user.id);
    return NextResponse.json({
      user: {
        id: data.user.id,
        name,
        email,
        role,
        eventId,
      },
      next: isOrganizer
        ? "Organizer account ready. Open Admin to run the event."
        : "Enter an event code to join as presenter, voter, judge, or organizer.",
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
    role: (isOrganizer ? "admin" : "unassigned") as Role,
    eventId: isOrganizer ? db.events[0]?.id : undefined,
  };

  await updateDb((draft) => {
    draft.users.push(user);
  });
  await setSessionCookie(user.id);

  return NextResponse.json({
    user,
    next: isOrganizer
      ? "Organizer account ready. Open Admin to run the event."
      : "Enter an event code to join as presenter, voter, judge, or organizer.",
    backend: "local",
  });
}
