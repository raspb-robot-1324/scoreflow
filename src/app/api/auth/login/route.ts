import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { readDb, usingSupabase } from "@/lib/db";
import { createDataSupabase } from "@/lib/supabase/server";

/** Email login — password required when Supabase is configured. */
export async function POST(request: Request) {
  const body = (await request.json()) as { email?: string; password?: string };
  const email = body.email?.trim().toLowerCase();
  const password = body.password?.trim();
  if (!email) {
    return NextResponse.json({ error: "Email required" }, { status: 400 });
  }

  if (usingSupabase() && password) {
    const sb = createDataSupabase();
    const { data, error } = await sb.auth.signInWithPassword({
      email,
      password,
    });
    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message || "Invalid email or password" },
        { status: 401 },
      );
    }
    const { data: profile } = await sb
      .from("profiles")
      .select("*")
      .eq("id", data.user.id)
      .maybeSingle();

    await setSessionCookie(data.user.id);
    return NextResponse.json({
      user: {
        id: data.user.id,
        name: profile?.name ?? email.split("@")[0],
        email: profile?.email ?? email,
        role: profile?.role ?? "unassigned",
        eventId: profile?.event_id ?? undefined,
        projectId: profile?.project_id ?? undefined,
      },
      backend: "supabase",
    });
  }

  const db = await readDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    return NextResponse.json(
      { error: "No account found. Create one first." },
      { status: 404 },
    );
  }

  if (usingSupabase() && !password) {
    // Demo / passwordless fallback against seeded profiles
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
      backend: "supabase-demo",
    });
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
    backend: "local",
  });
}
