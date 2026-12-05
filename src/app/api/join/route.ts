import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { resolveJoinCode, roleForCodeKind } from "@/lib/codes";
import { getUser, readDb, updateDb } from "@/lib/db";

/**
 * Claim an event role via organizer-issued code:
 * - participantJoinCode → presenting track
 * - voterJoinCode → unrelated voting track
 * - judgeInviteCode → designated judges
 * - organizerJoinCode → co-organizer (admin)
 */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = (await request.json()) as { code?: string };
  if (!body.code?.trim()) {
    return NextResponse.json({ error: "code required" }, { status: 400 });
  }

  const db = await readDb();
  const resolved = resolveJoinCode(db, body.code);
  if (!resolved) {
    return NextResponse.json(
      { error: "Invalid code. Ask an organizer for the right track code." },
      { status: 404 },
    );
  }

  const current = getUser(db, session.id);
  if (!current) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Admins keep admin privileges but can attach to an event.
  if (current.role === "admin") {
    const updated = await updateDb((draft) => {
      const u = draft.users.find((x) => x.id === session.id);
      if (!u) return;
      u.eventId = resolved.event.id;
    });
    return NextResponse.json({
      user: getUser(updated, session.id),
      event: resolved.event,
      kind: "admin",
      message: "Attached to event as organizer.",
    });
  }

  if (
    current.role !== "unassigned" &&
    current.eventId &&
    current.eventId !== resolved.event.id
  ) {
    return NextResponse.json(
      {
        error:
          "You already joined a different event. Ask an organizer to reset your role if needed.",
      },
      { status: 400 },
    );
  }

  const nextRole = roleForCodeKind(resolved.kind);

  if (
    current.role !== "unassigned" &&
    current.role !== nextRole &&
    current.eventId === resolved.event.id
  ) {
    return NextResponse.json(
      {
        error: `You are already signed in as ${current.role}. Presenters and voters are separate tracks.`,
      },
      { status: 400 },
    );
  }

  const updated = await updateDb((draft) => {
    const u = draft.users.find((x) => x.id === session.id);
    if (!u) return;
    u.role = nextRole;
    u.eventId = resolved.event.id;
    if (nextRole !== "participant") {
      u.projectId = undefined;
    }
  });

  return NextResponse.json({
    user: getUser(updated, session.id),
    event: resolved.event,
    kind: resolved.kind,
    message:
      nextRole === "participant"
        ? "Joined the presenting track. Create or join a project team next."
        : nextRole === "voter"
          ? "Joined the voting track. You can vote when the organizer opens voting — you do not submit a project."
          : nextRole === "admin"
            ? "Joined as an organizer. Open Admin to manage the event."
            : "Joined as a judge. Wait for project assignments from organizers.",
  });
}
