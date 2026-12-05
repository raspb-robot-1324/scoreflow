import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { readDb, updateDb } from "@/lib/db";
import { validatePeerBallot } from "@/lib/scoring";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const db = await readDb();
  const event = user.eventId
    ? db.events.find((e) => e.id === user.eventId)
    : db.events[0];
  const mine =
    db.peerBallots.find(
      (b) => b.voterId === user.id && b.eventId === event?.id,
    ) ?? null;
  return NextResponse.json({
    ballot: mine,
    peerVoteLimit: event?.peerVoteLimit ?? 3,
    peerVotePoints: event?.peerVotePoints ?? 1,
    phase: event?.phase,
    role: user.role,
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  if (user.role !== "voter") {
    return NextResponse.json(
      {
        error:
          "Only the voting track can cast peer votes. Presenters submit projects; they do not vote.",
      },
      { status: 403 },
    );
  }

  const body = (await request.json()) as { projectIds?: string[] };
  const projectIds = body.projectIds ?? [];

  const db = await readDb();
  const error = validatePeerBallot(user.id, projectIds, db);
  if (error) {
    return NextResponse.json({ error }, { status: 400 });
  }

  await updateDb((draft) => {
    draft.peerBallots = draft.peerBallots.filter((b) => b.voterId !== user.id);
    draft.peerBallots.push({
      voterId: user.id,
      eventId: user.eventId!,
      projectIds,
      submittedAt: new Date().toISOString(),
    });
  });

  return NextResponse.json({
    ok: true,
    ballot: { voterId: user.id, projectIds },
  });
}
