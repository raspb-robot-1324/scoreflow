import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getUserEvent, readDb } from "@/lib/db";
import { buildLeaderboard } from "@/lib/scoring";
import { sanitizeProjectForViewer } from "@/lib/sanitize-project";
import { canSeeModeration, canViewLeaderboard } from "@/lib/visibility";

export async function GET(request: Request) {
  const db = await readDb();
  const user = await getSessionUser();
  if (!canViewLeaderboard(user)) {
    return NextResponse.json(
      { error: "Participants and voters cannot view the leaderboard." },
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

  const showModeration = canSeeModeration(user);
  const event = db.events.find((e) => e.id === eventId) ?? null;
  const leaderboard = buildLeaderboard(db, eventId)
    .filter((row) => showModeration || !row.disqualified)
    .map((row) => ({
      ...row,
      project: sanitizeProjectForViewer(row.project, user),
      disqualified: showModeration ? row.disqualified : false,
    }));

  return NextResponse.json({
    event,
    leaderboard,
    peerBallotCount: db.peerBallots.filter((b) => b.eventId === eventId).length,
    judgeScoreCount: db.judgeScores.filter((s) =>
      db.projects.some((p) => p.id === s.projectId && p.eventId === eventId),
    ).length,
  });
}
