import type { Metadata } from "next";
import Link from "next/link";
import { Qr, siteOrigin } from "@/components/projects/qr";
import { ClosedScreen } from "@/components/shell/closed-screen";
import { Page } from "@/components/shell/page";
import { ProjectEditor } from "@/components/team/project-editor";
import { StartWindows, TeamWindow } from "@/components/team/team-windows";
import { Window } from "@/components/ui/window";
import { getTranslator } from "@/lib/i18n/server";
import { getStore } from "@/lib/store";
import { ownerOf } from "@/lib/team";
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
  const project = user.projectId ? await store.getProject(user.projectId) : null;
  const open = event?.phase === "submission";

  if (!project) {
    return (
      <Page title={t("nav.mine")}>
        {open ? (
          <StartWindows />
        ) : (
          <Window
            title={t(event?.phase === "draft" ? "team.early.title" : "team.late.title")}
            className="max-w-[560px]"
          >
            <p>{t(event?.phase === "draft" ? "team.early.text" : "team.late.text")}</p>
          </Window>
        )}
      </Page>
    );
  }

  const members = await store.listMembers([project.id]);
  if (open) {
    return (
      <Page title={t("nav.mine")}>
        <ProjectEditor
          key={project.id}
          project={editorProject(project)}
          sideFirst={members.length === 1}
          side={
            <TeamWindow
              project={{ id: project.id, name: project.name, joinCode: project.joinCode }}
              members={members.map(({ id, name }) => ({ id, name }))}
              owner={ownerOf(project, members)?.id}
              me={user.id}
            />
          }
        />
      </Page>
    );
  }

  // Writing is over: what matters now is where to stand.
  return (
    <Page title={t("nav.mine")}>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_330px]">
        <Window title={project.boothNumber ? t("booth.yours") : t("booth.none.title")}>
          {project.boothNumber && (
            <p className="sheet mb-5 grid min-h-[210px] place-items-center px-4 py-6 font-px text-[clamp(120px,22vw,230px)] leading-[0.72] text-deep">
              {project.boothNumber}
            </p>
          )}
          <p className="max-w-[60ch]">
            {project.boothNumber ? t(`booth.${event?.phase === "judging" ? "judging" : "voting"}`) : t("booth.none.text")}
          </p>
        </Window>
        <Window title={project.name}>
          <Qr
            value={`${await siteOrigin()}/projects/${project.id}`}
            label={t("qr.label", { name: project.name })}
            className="sheet block w-full"
          />
          <p className="mt-3 text-[16px] leading-snug">{t("qr.text")}</p>
          <Link href={`/projects/${project.id}`} className="btn btn-alt btn-sm mt-3 w-full">
            {t("booth.page")}
          </Link>
        </Window>
      </div>
    </Page>
  );
}
