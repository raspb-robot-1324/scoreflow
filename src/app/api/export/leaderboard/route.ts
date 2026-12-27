import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { primaryEvent } from "@/lib/events";
import { route } from "@/lib/http";
import { canSeeResults } from "@/lib/phase-access";
import { buildResults, prizeWinner } from "@/lib/scoring";
import { getStore } from "@/lib/store";

/** Quotes a cell, and stops spreadsheets from running it as a formula. */
function cell(value: string | number | null): string {
  if (typeof value === "number") return String(value);
  const text = value ?? "";
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export const GET = route(async () => {
  const user = await requireUser();
  if (!canSeeResults(user)) throw new AppError("FORBIDDEN");

  const store = await getStore();
  const eventId = user.eventId ?? primaryEvent(await store.listEvents())?.id;
  const snapshot = eventId ? await store.getSnapshot(eventId) : null;
  if (!snapshot) throw new AppError("EVENT_NOT_FOUND");

  const { judges, publicChoice } = buildResults(snapshot);
  const winner = prizeWinner(snapshot);
  const projects = new Map(snapshot.projects.map((p) => [p.id, p]));
  const rows = [
    [
      "judge_rank",
      "public_choice_rank",
      "booth",
      "project",
      "team",
      "judge_average",
      "judges_done",
      "judges_assigned",
      "public_choice_votes",
      "public_choice_points",
      "entrepreneurship_prize",
      "disqualified",
      "ai_flagged",
      "github",
      "website",
    ],
    ...judges.map((entry) => {
      const project = projects.get(entry.projectId)!;
      const team = [
        ...snapshot.users.filter((u) => u.projectId === project.id).map((u) => u.name),
        ...project.memberNames,
      ];
      return [
        entry.rank,
        publicChoice.find((p) => p.projectId === entry.projectId)?.rank ?? null,
        project.boothNumber ?? "",
        project.name,
        team.join("; "),
        entry.judgeScore,
        entry.judgesCompleted,
        entry.judgesAssigned,
        entry.peerVotes,
        entry.peerPoints,
        entry.projectId === winner?.id ? "yes" : "no",
        entry.disqualified ? "yes" : "no",
        project.aiFlagged ? "yes" : "no",
        project.githubUrl,
        project.websiteUrl,
      ];
    }),
  ];

  // The BOM makes Excel read accents correctly.
  const csv = `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${snapshot.event.slug || "event"}-results.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
});
