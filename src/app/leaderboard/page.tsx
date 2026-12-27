import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresh } from "@/components/shell/auto-refresh";
import { Page } from "@/components/shell/page";
import { Window } from "@/components/ui/window";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { tally } from "@/lib/preflight";
import { buildResults, placePoints, prizeWinner } from "@/lib/scoring";
import { getStore } from "@/lib/store";
import type { LeaderboardEntry } from "@/lib/types";
import { requireViewer } from "@/lib/viewer";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslator())("nav.results") };
}

export default async function ResultsPage() {
  const [t, locale, { user, event }] = await Promise.all([
    getTranslator(),
    getLocale(),
    requireViewer(["judge", "admin"], "/leaderboard"),
  ]);
  const snapshot = event && (await (await getStore()).getSnapshot(event.id));
  if (!snapshot || snapshot.projects.length === 0) {
    return (
      <Page title={t("nav.results")}>
        <Window title={t("projects.empty.title")} className="max-w-[560px]">
          <p>{t("projects.empty.text")}</p>
        </Window>
      </Page>
    );
  }

  const { judges, publicChoice } = buildResults(snapshot);
  const now = tally(snapshot);
  const winner = prizeWinner(snapshot);
  const missing = now.scoresExpected - now.scoresDone;
  const projects = new Map(snapshot.projects.map((p) => [p.id, p]));
  const number = new Intl.NumberFormat(`${locale}-CA`);

  const points = new Intl.ListFormat(`${locale}-CA`).format(placePoints(snapshot.event).map(String));

  const list = (
    entries: LeaderboardEntry[],
    detail: (entry: LeaderboardEntry) => string,
    value: (entry: LeaderboardEntry) => string,
  ) => (
    <ol className="sheet rows">
      {entries.map((entry) => {
        const project = projects.get(entry.projectId)!;
        const podium = entry.rank !== null && entry.rank <= 3;
        const note = entry.disqualified
          ? t("mark.disqualified")
          : [entry.tied && t("results.tied"), detail(entry)].filter(Boolean).join(" · ");
        return (
          <li key={entry.projectId}>
            <Link
              href={`/projects/${entry.projectId}`}
              className="flex items-center gap-4 px-4 py-2.5 no-underline hover:bg-ice"
            >
              <span
                className={`flex-none text-center font-px leading-[0.8] ${
                  podium ? "w-[58px] text-[76px] text-deep" : "w-[58px] text-[35px] text-dim"
                }`}
              >
                {entry.rank ?? "–"}
              </span>
              <span className="flex-1 leading-snug">
                <b className="block">{project.name}</b>
                <span className="block text-[15px] text-dim">{note}</span>
                {/* For organizers to settle before prizes are handed out. */}
                {user.role === "admin" && project.aiFlagged && (
                  <span className="mt-0.5 block text-[15px] text-stop">
                    <b>{t("admin.aiFlagged")}</b> {project.aiFlagNote}
                  </span>
                )}
              </span>
              <span className={`flex-none font-px leading-none ${podium ? "text-[43px]" : "text-[31px]"}`}>
                {entry.disqualified ? "" : value(entry)}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );

  return (
    <Page
      title={t("nav.results")}
      actions={
        <a href="/api/export/leaderboard" className="btn btn-alt" download>
          {t("results.csv")}
        </a>
      }
    >
      <AutoRefresh seconds={15} />
      {(missing > 0 || now.withoutJudge > 0) && (
        <p className="win !p-4 leading-snug">
          <b>{t("results.notFinal")}</b>{" "}
          {[
            missing > 0 && t.count("results.missing", missing),
            now.withoutJudge > 0 && t.count("warn.withoutJudge", now.withoutJudge),
          ]
            .filter(Boolean)
            .join(" ")}
        </p>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Window title={t("results.judges")}>
          <p className="mb-3.5 leading-snug">{t("results.judgesText")}</p>
          {list(
            judges,
            (e) => t("results.scores", { done: e.judgesCompleted, total: e.judgesAssigned }),
            (e) => (e.judgesCompleted > 0 ? number.format(e.judgeScore) : "–"),
          )}
        </Window>
        <Window title={t("results.public")}>
          <p className="mb-3.5 leading-snug">
            {t("results.publicText", { ballots: now.ballots, voters: now.voters, points })}
          </p>
          {list(
            publicChoice,
            (e) => (e.peerVotes > 0 ? t.count("results.ballots", e.peerVotes) : ""),
            (e) => number.format(e.peerPoints),
          )}
        </Window>
      </div>
      {(winner || now.prizeMissing) && (
        <Window title={t("prize.name")}>
          <p className="mb-3.5 leading-snug">{t("results.prizeText")}</p>
          {winner ? (
            <Link
              href={`/projects/${winner.id}`}
              className="sheet block px-4 py-3 font-px text-[43px] leading-[0.95] text-deep no-underline hover:bg-ice"
            >
              {winner.name}
            </Link>
          ) : (
            <p className="sheet px-4 py-3">{t("prize.none")}</p>
          )}
        </Window>
      )}
    </Page>
  );
}
