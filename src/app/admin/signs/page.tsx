import type { Metadata } from "next";
import Link from "next/link";
import { PrintButton } from "@/components/admin/print-button";
import { Qr, siteOrigin } from "@/components/projects/qr";
import { compareBooths } from "@/lib/assign";
import { EDITION_NAME } from "@/lib/edition";
import { getTranslator } from "@/lib/i18n/server";
import { getStore } from "@/lib/store";
import { requireViewer } from "@/lib/viewer";
import { teamNames } from "@/lib/views";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslator())("signs.title") };
}

/** One sheet of paper per table: number, project, and a code that opens it. */
export default async function SignsPage() {
  const { event } = await requireViewer(["admin"], "/admin/signs");
  const [t, origin, store] = await Promise.all([getTranslator(), siteOrigin(), getStore()]);
  const projects = event
    ? (await store.listProjects(event.id)).filter((p) => !p.vetoed).sort(compareBooths)
    : [];
  const members = await store.listMembers(projects.map((p) => p.id));

  return (
    <main className="mx-auto max-w-[900px] px-gutter py-8 print:max-w-none print:p-0">
      <div className="no-print win mb-7 flex flex-wrap items-center gap-3 !p-4">
        <p className="flex-1 basis-[260px] leading-snug">{t("signs.text")}</p>
        <Link href="/admin?tab=projects" className="btn btn-alt">
          {t("signs.back")}
        </Link>
        <PrintButton label={t("signs.print")} />
      </div>
      <ul className="grid gap-7 print:block">
        {projects.map((project) => (
          <li
            key={project.id}
            className="flex min-h-[620px] flex-col border-3 border-ink bg-white p-10 [break-after:page] print:min-h-[94vh] print:border-0"
          >
            <p className="font-px text-[27px] leading-none">{EDITION_NAME}</p>
            <div className="mt-6 flex flex-1 items-center justify-between gap-8">
              <p className="font-px text-[clamp(150px,34vw,360px)] leading-[0.7]">
                {project.boothNumber ?? "?"}
              </p>
              <Qr
                value={`${origin}/projects/${project.id}`}
                label={t("qr.label", { name: project.name })}
                className="w-[38%] max-w-[300px] flex-none"
              />
            </div>
            <h2 className="mt-8 text-[clamp(44px,7vw,76px)] leading-[0.9]">{project.name}</h2>
            <p className="mt-3 text-[21px] leading-snug">{teamNames(project, members).join(", ")}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
