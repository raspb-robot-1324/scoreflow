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
  const mine = db.peerBallots.find((b) => b.voterId === user.id) ?? null;
  return NextResponse.json({
    ballot: mine,
    peerVoteLimit: db.event.peerVoteLimit,
    peerVotePoints: db.event.peerVotePoints,
    phase: db.event.phase,
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  if (user.role !== "participant") {
    return NextResponse.json(
      { error: "Only participants cast peer votes" },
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
      projectIds,
      submittedAt: new Date().toISOString(),
    });
  });

  return NextResponse.json({
    ok: true,
    ballot: { voterId: user.id, projectIds },
  });
}
