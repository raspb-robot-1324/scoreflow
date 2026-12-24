import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { PhaseLockScreen } from "@/components/phase-lock";
import { Badge } from "@/components/ui/badge";
import { getSessionUser } from "@/lib/auth";
import { getUserEvent, readDb } from "@/lib/db";
import { getTranslator } from "@/lib/i18n-server";
import {
  canAccessEvent,
  isAdminRole,
  phaseLockMessage,
} from "@/lib/phase-access";
import {
  buildLeaderboard,
  buildPublicChoiceLeaderboard,
} from "@/lib/scoring";
import { canSeeModeration, canViewLeaderboard } from "@/lib/visibility";

export default async function LeaderboardPage() {
  const user = await getSessionUser();
  const { t } = await getTranslator();
  const db = await readDb();
  const showModeration = canSeeModeration(user);
  const event = user ? getUserEvent(db, user) : db.events[0];

  if (
    event &&
    !isAdminRole(user?.role) &&
    ((user && !canAccessEvent(event.phase, user)) ||
      (!user && (event.phase === "draft" || event.phase === "closed")))
  ) {
    return (
      <PhaseLockScreen
        user={user}
        phase={event.phase}
        title="Leaderboard unavailable"
        message={
          user
            ? phaseLockMessage(event.phase, user)
            : event.phase === "closed"
              ? "Event is closed. Only organizers can access it."
              : "Event is in draft."
        }
      />
    );
  }

  if (!canViewLeaderboard(user)) {
    const isParticipant = user?.role === "participant";
    return (
      <div className="min-h-screen">
        <SiteHeader user={user} />
        <main className="mx-auto max-w-3xl px-4 py-16 md:px-6">
          <div className="bhx-panel p-6 md:p-8">
            <h1 className="font-display text-3xl font-bold text-sky-950">
              {t("leaderboard.hiddenTitle")}
            </h1>
            <p className="mt-3 text-sky-900/70">
              {isParticipant
                ? t("leaderboard.hiddenBlurbParticipant")
                : t("leaderboard.hiddenBlurb")}
            </p>
            <Link
              href={isParticipant ? "/dashboard" : "/vote"}
              className="mt-6 inline-flex rounded-full bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
            >
              {isParticipant
                ? t("leaderboard.goProjects")
                : t("leaderboard.goVote")}
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const judgeRows = event
    ? buildLeaderboard(db, event.id).filter(
        (row) => showModeration || !row.disqualified,
      )
    : [];

  const publicChoiceRows = event
    ? buildPublicChoiceLeaderboard(db, event.id).filter(
        (row) => showModeration || !row.disqualified,
      )
    : [];

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        <div className="mb-8">
          <h1 className="font-display text-3xl font-bold text-sky-950 md:text-4xl">
            {t("leaderboard.title")}
          </h1>
          <p className="mt-2 max-w-2xl text-sky-900/70">
            {event ? t("leaderboard.blurb") : t("leaderboard.noEvent")}
          </p>
          {user?.role === "admin" && event && (
            <a
              href={`/api/export/leaderboard?eventId=${event.id}`}
              className="mt-3 inline-flex rounded-full border border-sky-300 bg-white px-4 py-2 text-sm font-semibold text-sky-800 hover:bg-sky-50"
            >
              {t("leaderboard.export")}
            </a>
          )}
        </div>

        <section className="mb-10">
          <div className="mb-3">
            <h2 className="font-display text-2xl font-bold text-sky-950">
              {t("leaderboard.judgesTitle")}
            </h2>
            <p className="text-sm text-sky-900/70">
              {t("leaderboard.judgesBlurb")}
            </p>
          </div>
          <div className="bhx-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="bg-sky-800 text-sky-50">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">{t("leaderboard.project")}</th>
                    <th className="px-4 py-3">{t("leaderboard.judge")}</th>
                    <th className="px-4 py-3">{t("leaderboard.judges")}</th>
                    {showModeration ? (
                      <th className="px-4 py-3">{t("leaderboard.flags")}</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {judgeRows.map((row, index) => (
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
                      <td className="px-4 py-3 font-semibold text-sky-900">
                        {row.judgeScore.toFixed(1)}
                      </td>
                      <td className="px-4 py-3">
                        {row.judgesCompleted}/{row.judgesAssigned || "—"}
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
        </section>

        <section>
          <div className="mb-3">
            <h2 className="font-display text-2xl font-bold text-sky-950">
              {t("leaderboard.publicChoiceTitle")}
            </h2>
            <p className="text-sm text-sky-900/70">
              {t("leaderboard.publicChoiceBlurb")}
            </p>
          </div>
          <div className="bhx-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="bg-sky-800 text-sky-50">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">{t("leaderboard.project")}</th>
                    <th className="px-4 py-3">{t("leaderboard.votes")}</th>
                    {showModeration ? (
                      <th className="px-4 py-3">{t("leaderboard.flags")}</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {publicChoiceRows.map((row, index) => (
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
                      <td className="px-4 py-3 font-semibold text-sky-900">
                        {row.peerPoints}
                        <span className="font-normal text-xs text-sky-700/50">
                          {" "}
                          ({row.peerVotes})
                        </span>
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
        </section>
      </main>
    </div>
  );
}
