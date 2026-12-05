import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { buildLeaderboard } from "@/lib/scoring";

export async function GET() {
  const db = await readDb();
  return NextResponse.json({
    event: db.event,
    leaderboard: buildLeaderboard(db),
    peerBallotCount: db.peerBallots.length,
    judgeScoreCount: db.judgeScores.length,
  });
}
