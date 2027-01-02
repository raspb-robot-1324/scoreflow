import type { Metadata } from "next";
import Link from "next/link";
import { ClosedScreen } from "@/components/shell/closed-screen";
import { Page } from "@/components/shell/page";
import { Window } from "@/components/ui/window";
import { BallotDesk } from "@/components/voting/ballot-desk";
import { compareBooths } from "@/lib/assign";
import { getTranslator } from "@/lib/i18n/server";
import { canBrowseProjects } from "@/lib/phase-access";
import { placePoints, rankedPicks, requiredPicks } from "@/lib/scoring";
import { getStore } from "@/lib/store";
import { requireViewer } from "@/lib/viewer";
import { projectSummary } from "@/lib/views";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslator())("nav.vote") };
}

export default async function VotePage() {
  const [t, { user, event }] = await Promise.all([
    getTranslator(),
    requireViewer(["voter"], "/vote"),
  ]);
  if (event?.phase === "closed") return <ClosedScreen />;

  const store = await getStore();
  const [projects, ballot] = event
    ? await Promise.all([store.listProjects(event.id), store.getBallot(user.id, event.id)])
    : [[], null];

  if (event?.phase !== "voting") {
    const over = event?.phase === "judging";
    const picked = (ballot?.projectIds ?? []).flatMap((id) => projects.find((p) => p.id === id) ?? []);
    return (
      <Page title={t("nav.vote")}>
        <Window title={t(over ? "vote.over.title" : "vote.soon.title")} className="max-w-[560px]">
          <p>{t(over ? (picked.length > 0 ? "vote.over.text" : "vote.over.none") : "vote.soon.text")}</p>
          {over && picked.length > 0 && (
            <ol className="sheet rows mt-4">
              {picked.map((project, i) => (
                <li key={project.id} className="flex items-center px-3 py-2 font-semibold leading-tight">
                  <span className="w-7 flex-none font-px text-[31px] leading-none text-deep">{i + 1}</span>
                  {project.name}
                </li>
              ))}
            </ol>
          )}
          {canBrowseProjects(event?.phase, user) && (
            <Link href="/projects" className="btn btn-alt mt-5">
              {t("home.browse")}
            </Link>
          )}
        </Window>
      </Page>
    );
  }

  const votable = projects.filter((p) => !p.vetoed).sort(compareBooths);
  const members = await store.listMembers(votable.map((p) => p.id));
  const saved = rankedPicks(ballot, projects);
  const needed = requiredPicks(event, votable.length);

  return (
    <Page title={t("nav.vote")}>
      {votable.length === 0 ? (
        <Window title={t("projects.empty.title")} className="max-w-[560px]">
          <p>{t("projects.empty.text")}</p>
        </Window>
      ) : (
        <>
          <p className="win max-w-[72ch] !p-4 leading-snug">{t.count("vote.intro", needed)}</p>
          <BallotDesk
            projects={votable.map((p) => projectSummary(p, members))}
            saved={saved}
            needed={needed}
            points={placePoints(event)}
            ids={{ eventId: event.id, userId: user.id }}
            lostPick={saved.length < (ballot?.projectIds.length ?? 0)}
            readOnly={Boolean(user.viewAs)}
          />
        </>
      )}
    </Page>
  );
}
