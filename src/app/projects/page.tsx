import type { Metadata } from "next";
import { ProjectGrid } from "@/components/projects/project-grid";
import { ClosedScreen } from "@/components/shell/closed-screen";
import { Page } from "@/components/shell/page";
import { Window } from "@/components/ui/window";
import { compareBooths } from "@/lib/assign";
import { getTranslator } from "@/lib/i18n/server";
import { canBrowseProjects, isStaff } from "@/lib/phase-access";
import { rankedPicks } from "@/lib/scoring";
import { loadPrize } from "@/lib/services/prize";
import { getStore } from "@/lib/store";
import { getViewer } from "@/lib/viewer";
import { projectSummary } from "@/lib/views";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslator())("nav.projects") };
}

export default async function ProjectsPage() {
  const [t, { user, event }] = await Promise.all([getTranslator(), getViewer()]);
  if (event?.phase === "closed" && user?.role !== "admin") return <ClosedScreen />;

  if (!event || !canBrowseProjects(event.phase, user)) {
    return (
      <Page title={t("nav.projects")}>
        <Window title={t("projects.soon.title")} className="max-w-[560px]">
          <p>{t("projects.soon.text")}</p>
        </Window>
      </Page>
    );
  }

  const store = await getStore();
  const projects = (await store.listProjects(event.id)).sort(compareBooths);
  const members = await store.listMembers(projects.map((p) => p.id));

  const marks: Record<string, string> = {};
  if (user?.projectId) marks[user.projectId] = t("mark.yours");
  if (user?.role === "voter") {
    const ballot = await store.getBallot(user.id, event.id);
    rankedPicks(ballot, projects).forEach((id, i) => {
      marks[id] = t.nth("vote.place", i + 1);
    });
  }
  if (user?.role === "entrepreneur") {
    const { winner } = await loadPrize(event);
    if (winner) marks[winner.id] = t("prize.chosen");
  }
  if (user && isStaff(user)) {
    const [assignments, scores] = await Promise.all([
      store.listAssignmentsForJudge(user.id),
      store.listScoresByJudge(user.id),
    ]);
    for (const { projectId } of assignments) marks[projectId] = t("mark.toScore");
    for (const { projectId } of scores) marks[projectId] = t("mark.scored");
    for (const { id, vetoed } of projects) if (vetoed) marks[id] = t("mark.disqualified");
  }

  return (
    <Page title={t("nav.projects")}>
      {projects.length === 0 ? (
        <Window title={t("projects.empty.title")} className="max-w-[560px]">
          <p>{t("projects.empty.text")}</p>
        </Window>
      ) : (
        <ProjectGrid projects={projects.map((p) => projectSummary(p, members))} marks={marks} />
      )}
    </Page>
  );
}
