import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { getSessionUser } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { buildLeaderboard } from "@/lib/scoring";

export default async function LeaderboardPage() {
  const user = await getSessionUser();
  const db = await readDb();
  const rows = buildLeaderboard(db);

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        <div className="mb-8">
          <h1 className="font-display text-3xl font-bold text-sky-950 md:text-4xl">
            Leaderboard
          </h1>
          <p className="mt-2 max-w-2xl text-sky-900/70">
            Peer votes contribute {db.event.peerVotePoints} point each (top{" "}
            {db.event.peerVoteLimit} picks). Judge scores are normalized to 0–100
            from the weighted rubric, then added for a combined ranking. Vetoed
            projects drop to the bottom.
          </p>
        </div>

        <div className="bhx-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-sky-800 text-sky-50">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Peer pts</th>
                  <th className="px-4 py-3">Judge avg</th>
                  <th className="px-4 py-3">Judges</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Flags</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr
                    key={row.project.id}
                    className="border-t border-sky-100 bg-white/70 odd:bg-sky-50/40"
                  >
                    <td className="px-4 py-3 font-semibold text-sky-900">
                      {row.disqualified ? "—" : index + 1}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/projects/${row.project.id}`}
                        className="font-medium text-sky-950 hover:underline"
                      >
                        {row.project.name}
                      </Link>
                      <p className="text-xs text-sky-800/60">{row.project.tagline}</p>
                    </td>
                    <td className="px-4 py-3">
                      {row.peerPoints}
                      <span className="text-xs text-sky-700/50">
                        {" "}
                        ({row.peerVotes} votes)
                      </span>
                    </td>
                    <td className="px-4 py-3">{row.judgeScore.toFixed(1)}</td>
                    <td className="px-4 py-3">
                      {row.judgesCompleted}/{row.judgesAssigned || "—"}
                    </td>
                    <td className="px-4 py-3 font-semibold text-sky-900">
                      {row.totalScore.toFixed(1)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {row.project.vetoed && (
                          <Badge className="bg-rose-600 text-white">Veto</Badge>
                        )}
                        {row.project.aiFlagged && (
                          <Badge className="bg-amber-500 text-white">AI</Badge>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
