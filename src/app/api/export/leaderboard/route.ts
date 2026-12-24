import { getSessionUser } from "@/lib/auth";
import { getUserEvent, readDb } from "@/lib/db";
import {
  buildLeaderboard,
  buildPublicChoiceLeaderboard,
} from "@/lib/scoring";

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
  const publicChoiceRows = buildPublicChoiceLeaderboard(db, eventId);
  const publicChoiceRankById = new Map<string, string>();
  publicChoiceRows.forEach((row, index) => {
    publicChoiceRankById.set(
      row.project.id,
      row.disqualified ? "" : String(index + 1),
    );
  });

  const header = [
    "judge_rank",
    "public_choice_rank",
    "project",
    "tagline",
    "judge_avg",
    "judges_completed",
    "judges_assigned",
    "public_choice_points",
    "public_choice_votes",
    "vetoed",
    "ai_flagged",
    "github",
    "website",
  ];

  const lines = [header.join(",")];
  rows.forEach((row, index) => {
    const judgeRank = row.disqualified ? "" : String(index + 1);
    const publicChoiceRank = publicChoiceRankById.get(row.project.id) ?? "";
    const cells = [
      judgeRank,
      publicChoiceRank,
      csv(row.project.name),
      csv(row.project.tagline),
      row.judgeScore.toFixed(2),
      row.judgesCompleted,
      row.judgesAssigned,
      row.peerPoints,
      row.peerVotes,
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
