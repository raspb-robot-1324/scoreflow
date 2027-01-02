import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { ThemeNote } from "@/components/draw/theme-note";
import { Photos } from "@/components/projects/photos";
import { Qr, siteOrigin } from "@/components/projects/qr";
import { PrizeButton } from "@/components/prize/prize-button";
import { StaffPanel } from "@/components/projects/staff-panel";
import { Page } from "@/components/shell/page";
import { PixelIcon } from "@/components/ui/pixel-icon";
import { Window } from "@/components/ui/window";
import { BallotButton } from "@/components/voting/ballot-button";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import {
  canBrowseProjects,
  canEditSubmissions,
  canPickPrize,
  canScore,
  canVote,
  isStaff,
} from "@/lib/phase-access";
import { rankedPicks, requiredPicks } from "@/lib/scoring";
import { loadDraw } from "@/lib/services/draw";
import { loadPrize } from "@/lib/services/prize";
import { getStore } from "@/lib/store";
import { getViewer } from "@/lib/viewer";
import { moderation, projectDetail } from "@/lib/views";

type Props = { params: Promise<{ id: string }> };

const STORY = [
  "inspiration",
  "howWeBuilt",
  "challenges",
  "accomplishments",
  "whatsNext",
] as const;

const load = cache(async (id: string) => {
  const store = await getStore();
  const { user } = await getViewer();
  const project = await store.getProject(id);
  if (!project) notFound();
  const event = await store.getEvent(project.eventId);
  // Before and after the event, the projects page explains what's going on.
  if (user?.projectId !== id && !canBrowseProjects(event?.phase, user)) redirect("/projects");
  return { store, user, project, event: event! };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { project } = await load((await params).id);
  return { title: project.name, description: project.tagline || undefined };
}

export default async function ProjectPage({ params }: Props) {
  const { id } = await params;
  const [t, { store, user, project, event }] = await Promise.all([getTranslator(), load(id)]);
  const detail = projectDetail(project, await store.listMembers([id]));
  const staff = isStaff(user);
  const own = user?.projectId === id;
  const draw = staff ? await loadDraw(event, id) : null;

  const links = [
    { href: detail.websiteUrl, label: t("field.websiteUrl") },
    { href: detail.githubUrl, label: t("field.githubUrl") },
    { href: detail.videoUrl, label: t("field.videoUrl") },
  ].filter((link) => link.href);

  let action: React.ReactNode = null;
  if (user && canVote(event.phase, user) && user.eventId === event.id && !project.vetoed) {
    const [ballot, projects] = await Promise.all([
      store.getBallot(user.id, event.id),
      store.listProjects(event.id),
    ]);
    const votable = projects.filter((p) => !p.vetoed).map((p) => p.id);
    action = (
      <BallotButton
        projectId={id}
        ids={{ eventId: event.id, userId: user.id }}
        saved={rankedPicks(ballot, projects)}
        votable={votable}
        needed={requiredPicks(event, votable.length)}
      />
    );
  } else if (user && canPickPrize(event.phase, user) && user.eventId === event.id && !project.vetoed) {
    const { winner } = await loadPrize(event);
    action = (
      <PrizeButton
        project={{ id, name: project.name }}
        current={winner && { id: winner.id, name: winner.name }}
        readOnly={Boolean(user.viewAs)}
      />
    );
  } else if (user && staff && canScore(event.phase, user) && !project.vetoed) {
    const [assignments, scores] = await Promise.all([
      store.listAssignmentsForJudge(user.id),
      store.listScoresByJudge(user.id),
    ]);
    if (user.role === "admin" || assignments.some((a) => a.projectId === id)) {
      const scored = scores.some((s) => s.projectId === id);
      action = (
        <Link href={`/judge/${id}`} className={scored ? "btn btn-alt" : "btn"}>
          {scored ? t("judge.change") : t("judge.score")}
        </Link>
      );
    }
  }
  const editHref =
    user?.role === "admin"
      ? `/projects/${id}/edit`
      : own && canEditSubmissions(event.phase, user)
        ? "/submit"
        : null;

  const story = STORY.filter((field) => detail[field]);

  return (
    <Page title={detail.name}>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
        <Window title={detail.tagline || t("project.about")} bodyClassName="md:!p-7">
          <Photos urls={detail.imageUrls} name={detail.name} />
          {!detail.description && story.length === 0 ? (
            <p>{t("project.blank")}</p>
          ) : (
            <div className="grid max-w-[68ch] gap-7">
              {detail.description && (
                <p className="whitespace-pre-line text-[19px] leading-[1.55]">{detail.description}</p>
              )}
              {story.map((field) => (
                <section key={field}>
                  <h2 className="mb-1.5 text-[31px] text-deep">{t(`story.${field}`)}</h2>
                  <p className="whitespace-pre-line">{detail[field]}</p>
                </section>
              ))}
            </div>
          )}
          {(detail.builtWith.length > 0 || detail.tags.length > 0) && (
            <dl className="mt-8 grid gap-5 border-t-3 border-ink pt-5 sm:grid-cols-2">
              {(["builtWith", "tags"] as const).map(
                (field) =>
                  detail[field].length > 0 && (
                    <div key={field}>
                      <dt className="font-px text-[27px] leading-none text-deep">
                        {t(`field.${field}`)}
                      </dt>
                      <dd className="mt-1">{detail[field].join(", ")}</dd>
                    </div>
                  ),
              )}
            </dl>
          )}
        </Window>

        <div className="grid gap-6 max-lg:row-start-1">
          <Window title={detail.boothNumber ? t("booth.n", { booth: detail.boothNumber }) : t("field.team")}>
            <p className="font-semibold leading-snug">{detail.team.join(", ") || t("project.noTeam")}</p>
            {(action || links.length > 0 || editHref) && (
              <div className="mt-4 grid gap-2.5">
                {action}
                {links.map(({ href, label }) => (
                  <a
                    key={href}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="btn btn-alt btn-sm justify-between"
                  >
                    {label}
                    <PixelIcon name="out" />
                    <span className="sr-only">{t("common.newTab")}</span>
                  </a>
                ))}
                {editHref && (
                  <Link href={editHref} className="btn btn-alt btn-sm">
                    {t("project.edit")}
                  </Link>
                )}
              </div>
            )}
          </Window>
          {staff && (
            <Window title={t("staff.title")}>
              {draw && (
                <ThemeNote draw={draw} label={t(draw.drawn ? "draw.theirs" : "path.theirs")} locale={await getLocale()} className="mb-3.5" />
              )}
              <StaffPanel projectId={id} info={moderation(project)} readOnly={Boolean(user?.viewAs)} />
            </Window>
          )}
          {(own || staff) && (
            <Window title={t("qr.title")} className="hidden lg:block">
              <Qr
                value={`${await siteOrigin()}/projects/${id}`}
                label={t("qr.label", { name: detail.name })}
                className="sheet mx-auto block w-full max-w-[210px]"
              />
              <p className="mt-3 text-[16px] leading-snug">{t("qr.text")}</p>
            </Window>
          )}
        </div>
      </div>
    </Page>
  );
}
