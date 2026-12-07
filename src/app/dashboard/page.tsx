import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { CheckBadges } from "@/components/check-badges";
import { PhaseLockScreen } from "@/components/phase-lock";
import { Badge } from "@/components/ui/badge";
import { TeamJoinForm } from "@/components/team-join-form";
import { getSessionUser } from "@/lib/auth";
import { getUserEvent, readDb } from "@/lib/db";
import { getTranslator } from "@/lib/i18n-server";
import {
  canAccessEvent,
  canMutateSubmission,
  phaseLockMessage,
} from "@/lib/phase-access";
import { canSeeModeration } from "@/lib/visibility";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "unassigned") redirect("/join");

  const { t } = await getTranslator();
  const db = await readDb();
  const event = getUserEvent(db, user);

  if (event && !canAccessEvent(event.phase, user)) {
    return (
      <PhaseLockScreen
        user={user}
        phase={event.phase}
        title="Event not open for your track"
        message={phaseLockMessage(event.phase, user)}
      />
    );
  }

  const projects = event
    ? db.projects.filter((p) => p.eventId === event.id)
    : [];
  const showModeration = canSeeModeration(user);
  const canSubmit = canMutateSubmission(event?.phase, user);

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-sky-700/70">
              {event?.name ?? t("dashboard.noEvent")} · {event?.phase ?? "—"} ·{" "}
              {t("dashboard.youAre")}{" "}
              <span className="capitalize">{user.role}</span>
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-sky-950 md:text-4xl">
              {user.role === "voter"
                ? t("dashboard.voterTitle")
                : t("dashboard.title")}
            </h1>
            <p className="mt-2 max-w-2xl text-sky-900/70">
              {user.role === "voter"
                ? t("dashboard.voterBlurb")
                : user.role === "participant"
                  ? t("dashboard.participantBlurb")
                  : t("dashboard.staffBlurb")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {user.role === "participant" && canSubmit && (
              <Link
                href="/submit"
                className="rounded-full border border-sky-300 bg-white px-5 py-2.5 text-sm font-semibold text-sky-800 shadow-sm hover:bg-sky-50"
              >
                {user.projectId ? t("dashboard.editMine") : t("dashboard.submit")}
              </Link>
            )}
            {user.role === "voter" && event?.phase === "voting" && (
              <Link
                href="/vote"
                className="rounded-full bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-sky-800"
              >
                {t("dashboard.castVotes")}
              </Link>
            )}
          </div>
        </div>

        {user.role === "participant" && !user.projectId && canSubmit && (
          <div className="bhx-panel mb-6 p-5">
            <h2 className="font-display text-lg font-semibold text-sky-950">
              {t("dashboard.joinTeamTitle")}
            </h2>
            <p className="mt-1 text-sm text-sky-800/70">
              {t("dashboard.joinTeamBlurb")}
            </p>
            <div className="mt-3">
              <TeamJoinForm />
            </div>
          </div>
        )}

        {user.role === "participant" && !canSubmit && (
          <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Submissions are locked in the <strong>{event?.phase}</strong> phase.
            You can still browse projects.
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((project) => {
            const members = db.users.filter((u) =>
              project.memberIds.includes(u.id),
            );
            return (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="bhx-panel block p-5 transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    {project.boothNumber ? (
                      <Badge className="mb-1.5 bg-sky-700 text-white">
                        {t("gallery.booth")} {project.boothNumber}
                      </Badge>
                    ) : null}
                    <h2 className="font-display text-xl font-semibold text-sky-950">
                      {project.name}
                    </h2>
                    <p className="mt-1 text-sm text-sky-800/75">
                      {project.tagline}
                    </p>
                  </div>
                  {showModeration ? (
                    <div className="flex flex-col items-end gap-1">
                      {project.vetoed && (
                        <Badge className="bg-rose-600 text-white">Vetoed</Badge>
                      )}
                      {project.aiFlagged && (
                        <Badge className="bg-amber-500 text-white">
                          AI flagged
                        </Badge>
                      )}
                    </div>
                  ) : null}
                </div>
                <p className="mt-3 line-clamp-2 text-sm text-sky-900/65">
                  {project.description}
                </p>
                {showModeration ? (
                  <div className="mt-4">
                    <CheckBadges checks={project.checks} compact />
                  </div>
                ) : null}
                <p className="mt-4 text-xs text-sky-800/55">
                  {members.map((m) => m.name).join(" · ")}
                </p>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
