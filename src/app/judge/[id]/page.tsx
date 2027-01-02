import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ThemeNote } from "@/components/draw/theme-note";
import { ScoreSheet } from "@/components/judging/score-sheet";
import { StaffPanel } from "@/components/projects/staff-panel";
import { Page } from "@/components/shell/page";
import { PixelIcon } from "@/components/ui/pixel-icon";
import { Window } from "@/components/ui/window";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { loadRoute, nextStop } from "@/lib/judge-route";
import { canScore } from "@/lib/phase-access";
import { loadDraw } from "@/lib/services/draw";
import { getStore } from "@/lib/store";
import { requireViewer } from "@/lib/viewer";
import { moderation, teamNames } from "@/lib/views";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslator())("nav.judge") };
}

export default async function ScorePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, event } = await requireViewer(["judge", "admin"], `/judge/${id}`);
  const store = await getStore();
  const project = await store.getProject(id);
  if (!project || !event || project.eventId !== event.id) notFound();

  const stops = await loadRoute(event, user.id);
  const assigned = stops.some((stop) => stop.id === id);
  if (!canScore(event.phase, user) || project.vetoed || (!assigned && user.trueRole !== "admin")) {
    redirect(`/projects/${id}`);
  }

  const [t, scores, members, draw] = await Promise.all([
    getTranslator(),
    store.listScoresByJudge(user.id),
    store.listMembers([id]),
    loadDraw(event, id),
  ]);
  const own = scores.find((score) => score.projectId === id);
  const links = [
    { href: project.websiteUrl, label: t("field.websiteUrl") },
    { href: project.githubUrl, label: t("field.githubUrl") },
    { href: project.videoUrl, label: t("field.videoUrl") },
  ].filter((link) => link.href);

  return (
    <Page title={project.boothNumber ? t("booth.n", { booth: project.boothNumber }) : t("nav.judge")}>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
        <Window title={project.name} bodyClassName="md:!p-7">
          <div className="mb-7 border-b-3 border-ink pb-5">
            {project.tagline && <p className="text-[19px] font-semibold leading-snug">{project.tagline}</p>}
            <p className="mt-1 text-dim">{teamNames(project, members).join(", ")}</p>
            <div className="mt-3.5 flex flex-wrap gap-2">
              <Link href={`/projects/${id}`} className="btn btn-alt btn-sm">
                {t("judge.readProject")}
              </Link>
              {links.map(({ href, label }) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="btn btn-alt btn-sm"
                >
                  {label}
                  <PixelIcon name="out" size={1.5} />
                  <span className="sr-only">{t("common.newTab")}</span>
                </a>
              ))}
            </div>
          </div>
          {draw && <ThemeNote draw={draw} label={t(draw.drawn ? "draw.theirs" : "path.theirs")} locale={await getLocale()} className="mb-7" />}
          <ScoreSheet
            key={id}
            judgeId={user.id}
            projectId={id}
            projectName={project.name}
            rubric={event.rubric}
            saved={own ? { scores: own.scores, notes: own.notes ?? "" } : null}
            nextId={nextStop(stops, id)?.id ?? null}
            readOnly={Boolean(user.viewAs)}
          />
        </Window>
        <div className="grid gap-6">
          <Link href="/judge" className="btn btn-alt">
            <PixelIcon name="left" />
            {t("judge.back")}
          </Link>
          <Window title={t("staff.title")}>
            <StaffPanel projectId={id} info={moderation(project)} readOnly={Boolean(user.viewAs)} />
          </Window>
        </div>
      </div>
    </Page>
  );
}
