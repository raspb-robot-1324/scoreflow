import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/shell/page";
import { ProjectEditor } from "@/components/team/project-editor";
import { getTranslator } from "@/lib/i18n/server";
import { getStore } from "@/lib/store";
import { requireViewer } from "@/lib/viewer";
import { editorProject } from "@/lib/views";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslator())("project.edit") };
}

/** Organizers can fix any project, in any phase. Teams use /submit. */
export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireViewer(["admin"], `/projects/${id}/edit`);
  const project = await (await getStore()).getProject(id);
  if (!project) notFound();
  return (
    <Page title={(await getTranslator())("project.edit")}>
      <ProjectEditor key={id} project={editorProject(project)} />
    </Page>
  );
}
