import { getSessionUser } from "@/lib/auth";
import { getUserEvent, readDb } from "@/lib/db";
import { buildLeaderboard } from "@/lib/scoring";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || (user.role !== "admin" && user.role !== "judge")) {
    return new Response("Forbidden", { status: 403 });
  }

  const db = await readDb();
  const url = new URL(request.url);
  const eventId =
    url.searchParams.get("eventId") ||
    user.eventId ||
    getUserEvent(db, user)?.id;
  if (!eventId) {
    return new Response("No event", { status: 404 });
  }

  const rows = buildLeaderboard(db, eventId);
  const header = [
    "rank",
    "project",
    "tagline",
    "peer_points",
    "peer_votes",
    "judge_avg",
    "judges_completed",
    "judges_assigned",
    "total",
    "vetoed",
    "ai_flagged",
    "github",
    "website",
  ];

  const lines = [header.join(",")];
  rows.forEach((row, index) => {
    const rank = row.disqualified ? "" : String(index + 1);
    const cells = [
      rank,
      csv(row.project.name),
      csv(row.project.tagline),
      row.peerPoints,
      row.peerVotes,
      row.judgeScore.toFixed(2),
      row.judgesCompleted,
      row.judgesAssigned,
      row.totalScore.toFixed(2),
      row.project.vetoed ? "yes" : "no",
      row.project.aiFlagged ? "yes" : "no",
      csv(row.project.githubUrl),
      csv(row.project.websiteUrl || ""),
    ];
    lines.push(cells.join(","));
  });

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="brebeufhx-leaderboard-${eventId}.csv"`,
    },
  });
}

function csv(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
