import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getUserEvent, readDb } from "@/lib/db";
import { buildLeaderboard } from "@/lib/scoring";

export async function GET(request: Request) {
  const db = await readDb();
  const user = await getSessionUser();
  if (user?.role === "voter") {
    return NextResponse.json(
      { error: "Voters cannot view the leaderboard." },
      { status: 403 },
    );
  }

  const url = new URL(request.url);
  const eventId =
    url.searchParams.get("eventId") ||
    user?.eventId ||
    getUserEvent(db, user ?? {})?.id ||
    db.events[0]?.id;

  if (!eventId) {
    return NextResponse.json({ event: null, leaderboard: [] });
  }

  const event = db.events.find((e) => e.id === eventId) ?? null;
  return NextResponse.json({
    event,
    leaderboard: buildLeaderboard(db, eventId),
    peerBallotCount: db.peerBallots.filter((b) => b.eventId === eventId).length,
    judgeScoreCount: db.judgeScores.filter((s) =>
      db.projects.some((p) => p.id === s.projectId && p.eventId === eventId),
    ).length,
  });
}
