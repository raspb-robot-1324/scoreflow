import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { getSessionUser } from "@/lib/auth";
import { getUserEvent, readDb } from "@/lib/db";
import { buildLeaderboard } from "@/lib/scoring";
import { canSeeModeration } from "@/lib/visibility";

export default async function LeaderboardPage() {
  const user = await getSessionUser();
  const db = await readDb();
  const showModeration = canSeeModeration(user);

  if (user?.role === "voter") {
    return (
      <div className="min-h-screen">
        <SiteHeader user={user} />
        <main className="mx-auto max-w-3xl px-4 py-16 md:px-6">
          <div className="bhx-panel p-6 md:p-8">
            <h1 className="font-display text-3xl font-bold text-sky-950">
              Leaderboard hidden
            </h1>
            <p className="mt-3 text-sky-900/70">
              Peer voters can&apos;t view rankings while voting is underway —
              that keeps ballots independent. Cast your top-3 on the vote page
              instead.
            </p>
            <Link
              href="/vote"
              className="mt-6 inline-flex rounded-full bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
            >
              Go to peer vote
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const event = user ? getUserEvent(db, user) : db.events[0];
  const rows = event
    ? buildLeaderboard(db, event.id).filter(
        (row) => showModeration || !row.disqualified,
      )
    : [];

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        <div className="mb-8">
          <h1 className="font-display text-3xl font-bold text-sky-950 md:text-4xl">
            Leaderboard
          </h1>
          <p className="mt-2 max-w-2xl text-sky-900/70">
            {event ? (
              <>
                {event.name}: voting-track peer votes contribute{" "}
                {event.peerVotePoints} point each (top {event.peerVoteLimit}).
                Presenters do not vote. Judge scores are normalized 0–100 and
                added for a combined ranking. Peer voters cannot view this page.
              </>
            ) : (
              "No event yet."
            )}
          </p>
          {user?.role === "admin" && event && (
            <a
              href={`/api/export/leaderboard?eventId=${event.id}`}
              className="mt-3 inline-flex rounded-full border border-sky-300 bg-white px-4 py-2 text-sm font-semibold text-sky-800 hover:bg-sky-50"
            >
              Export CSV
            </a>
          )}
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
                  {showModeration ? (
                    <th className="px-4 py-3">Flags</th>
                  ) : null}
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
                      <p className="text-xs text-sky-800/60">
                        {row.project.tagline}
                      </p>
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
                    {showModeration ? (
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {row.project.vetoed && (
                            <Badge className="bg-rose-600 text-white">
                              Veto
                            </Badge>
                          )}
                          {row.project.aiFlagged && (
                            <Badge className="bg-amber-500 text-white">
                              AI
                            </Badge>
                          )}
                        </div>
                      </td>
                    ) : null}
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
