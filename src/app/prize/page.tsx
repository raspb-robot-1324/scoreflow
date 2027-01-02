import type { Metadata } from "next";
import Link from "next/link";
import { PrizeDesk } from "@/components/prize/prize-desk";
import { AutoRefresh } from "@/components/shell/auto-refresh";
import { ClosedScreen } from "@/components/shell/closed-screen";
import { Page } from "@/components/shell/page";
import { Window } from "@/components/ui/window";
import { compareBooths } from "@/lib/assign";
import { getTranslator } from "@/lib/i18n/server";
import { canBrowseProjects, canPickPrize } from "@/lib/phase-access";
import { loadPrize } from "@/lib/services/prize";
import { getStore } from "@/lib/store";
import { requireViewer } from "@/lib/viewer";
import { projectSummary } from "@/lib/views";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslator())("nav.prize") };
}

export default async function PrizePage() {
  const [t, { user, event }] = await Promise.all([
    getTranslator(),
    requireViewer(["entrepreneur"], "/prize"),
  ]);
  if (event?.phase === "closed") return <ClosedScreen />;

  if (!event || !canPickPrize(event.phase, user)) {
    return (
      <Page title={t("nav.prize")}>
        <Window title={t("prize.name")} className="max-w-[560px]">
          <p>{t("prize.soon")}</p>
          {canBrowseProjects(event?.phase, user) && (
            <Link href="/projects" className="btn btn-alt mt-5">
              {t("home.browse")}
            </Link>
          )}
        </Window>
      </Page>
    );
  }

  const store = await getStore();
  const [projects, { winner, author, lost }] = await Promise.all([
    store.listProjects(event.id),
    loadPrize(event),
  ]);
  const eligible = projects.filter((p) => !p.vetoed).sort(compareBooths);
  const members = await store.listMembers(eligible.map((p) => p.id));

  return (
    <Page title={t("nav.prize")}>
      <AutoRefresh seconds={15} />
      <Window title={t("prize.name")} className="max-w-[72ch]">
        <p className="leading-snug">{t("prize.intro")}</p>
        <div className="sheet mt-4 px-4 py-3">
          {winner && author ? (
            <>
              <p className="font-px text-[34px] leading-[0.95] text-deep">{winner.name}</p>
              <p className="mt-1 text-[15px] text-dim">{t("prize.by", { name: author.name })}</p>
            </>
          ) : (
            <p className={lost ? "font-semibold" : undefined}>{t(lost ? "prize.lost" : "prize.none")}</p>
          )}
        </div>
      </Window>
      {eligible.length === 0 ? (
        <Window title={t("projects.empty.title")} className="max-w-[560px]">
          <p>{t("projects.empty.text")}</p>
        </Window>
      ) : (
        <PrizeDesk
          projects={eligible.map((p) => projectSummary(p, members))}
          current={winner && { id: winner.id, name: winner.name }}
          readOnly={Boolean(user.viewAs)}
        />
      )}
    </Page>
  );
}
