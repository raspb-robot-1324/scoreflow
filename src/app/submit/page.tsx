import type { Metadata } from "next";
import Link from "next/link";
import { DrawWindow } from "@/components/draw/draw-window";
import { ThemeNote } from "@/components/draw/theme-note";
import { Qr, siteOrigin } from "@/components/projects/qr";
import { AutoRefresh } from "@/components/shell/auto-refresh";
import { ClosedScreen } from "@/components/shell/closed-screen";
import { Page } from "@/components/shell/page";
import { ProjectEditor } from "@/components/team/project-editor";
import { ProjectStart, StartWindows, TeamWindow } from "@/components/team/team-windows";
import { Window } from "@/components/ui/window";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { canFormTeams } from "@/lib/phase-access";
import { loadPath } from "@/lib/services/draw";
import { getStore } from "@/lib/store";
import { ownerOf, teamNameOf } from "@/lib/team";
import { themesStatus } from "@/lib/themes";
import { requireViewer } from "@/lib/viewer";
import { editorProject } from "@/lib/views";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslator())("nav.mine") };
}

export default async function MyProjectPage() {
  const [t, { user, event }] = await Promise.all([
    getTranslator(),
    requireViewer(["participant"], "/submit"),
  ]);
  if (event?.phase === "closed") return <ClosedScreen />;

  const store = await getStore();
  const team = event && user.projectId ? await store.getTeam(user.projectId) : null;
  const forming = canFormTeams(event?.phase);
  const early = event?.phase === "draft" ? "early" : "late";
  const themed = event && themesStatus(event) !== "off";

  if (!event || !team) {
    return (
      <Page title={t("nav.team")}>
        {forming ? (
          <>
            <Window title={t("team.first.title")} className="max-w-[72ch]">
              <p className="leading-snug">{t("team.first.text")}</p>
              {themed && <p className="mt-2 leading-snug">{t("team.first.draw")}</p>}
            </Window>
            <StartWindows />
          </>
        ) : (
          <Window title={t(`team.${early}.title`)} className="max-w-[560px]">
            <p>{t(`team.${early}.text`)}</p>
          </Window>
        )}
      </Page>
    );
  }

  const [members, path] = await Promise.all([store.listMembers([team.id]), loadPath(event, team.id)]);

  if (forming) {
    const submissions = event.phase === "submission";
    const teamWindow = (
      <TeamWindow
        team={{ name: teamNameOf(team), joinCode: team.joinCode }}
        project={team.started ? { id: team.id, name: team.name } : undefined}
        members={members.map(({ id, name }) => ({ id, name }))}
        owner={ownerOf(team, members)?.id}
        me={user.id}
      />
    );
    return (
      <Page title={t(submissions ? "nav.mine" : "nav.team")}>
        {themed && (
          <DrawWindow key={`draw-${team.id}`} initial={path} canDraw={forming} readOnly={Boolean(user.viewAs)} />
        )}
        {submissions && team.started ? (
          <ProjectEditor
            key={team.id}
            project={editorProject(team)}
            sideFirst={members.length === 1}
            side={teamWindow}
          />
        ) : (
          <div className="grid items-start gap-6 md:grid-cols-2">
            {/* Shows teammates as they arrive, and the project once someone creates it. */}
            <AutoRefresh seconds={15} />
            {teamWindow}
            {submissions ? (
              <ProjectStart />
            ) : (
              <Window title={t("team.ready.title")}>
                <p className="leading-snug">{t("team.ready.text")}</p>
              </Window>
            )}
          </div>
        )}
      </Page>
    );
  }

  if (!team.started || event.phase === "draft") {
    return (
      <Page title={t("nav.team")}>
        <Window title={teamNameOf(team)} className="max-w-[560px]">
          <p>{t(event.phase === "draft" ? "team.early.text" : "team.noProject")}</p>
        </Window>
      </Page>
    );
  }

  // Writing is over: what matters now is where to stand.
  return (
    <Page title={t("nav.mine")}>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_330px]">
        <Window title={team.boothNumber ? t("booth.yours") : t("booth.none.title")}>
          {team.boothNumber && (
            <p className="sheet mb-5 grid min-h-[210px] place-items-center px-4 py-6 font-px text-[clamp(120px,22vw,230px)] leading-[0.72] text-deep">
              {team.boothNumber}
            </p>
          )}
          <p className="max-w-[60ch]">
            {team.boothNumber ? t(`booth.${event.phase === "judging" ? "judging" : "voting"}`) : t("booth.none.text")}
          </p>
          {path.draw && (
            <ThemeNote draw={path.draw} label={t(path.draw.drawn ? "draw.yours" : "path.yours")} locale={await getLocale()} className="mt-5 max-w-[60ch]" />
          )}
        </Window>
        <Window title={team.name}>
          <Qr
            value={`${await siteOrigin()}/projects/${team.id}`}
            label={t("qr.label", { name: team.name })}
            className="sheet block w-full"
          />
          <p className="mt-3 text-[16px] leading-snug">{t("qr.text")}</p>
          <Link href={`/projects/${team.id}`} className="btn btn-alt btn-sm mt-3 w-full">
            {t("booth.page")}
          </Link>
        </Window>
      </div>
    </Page>
  );
}
