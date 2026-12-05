import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { PhaseLockScreen } from "@/components/phase-lock";
import { SubmissionForm } from "@/components/submission-form";
import { TeamJoinForm } from "@/components/team-join-form";
import { getSessionUser } from "@/lib/auth";
import { getUserEvent, readDb } from "@/lib/db";
import { getTranslator } from "@/lib/i18n-server";
import {
  canAccessEvent,
  canMutateSubmission,
  phaseLockMessage,
} from "@/lib/phase-access";

export default async function SubmitPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "unassigned") redirect("/join");
  if (user.role !== "participant") {
    redirect("/dashboard");
  }
  if (user.projectId) redirect(`/projects/${user.projectId}/edit`);

  const { t } = await getTranslator();
  const db = await readDb();
  const event = getUserEvent(db, user);

  if (event && !canAccessEvent(event.phase, user)) {
    return (
      <PhaseLockScreen
        user={user}
        phase={event.phase}
        title="Event not open"
        message={phaseLockMessage(event.phase, user)}
      />
    );
  }

  if (!canMutateSubmission(event?.phase, user)) {
    return (
      <PhaseLockScreen
        user={user}
        phase={event?.phase}
        title="Submissions locked"
        message={
          event?.phase === "voting" || event?.phase === "judging"
            ? "Submissions are locked during voting and judging."
            : "Submissions are not open in this phase."
        }
        homeHref="/dashboard"
      />
    );
  }

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-3xl px-4 py-8 md:px-6">
        <h1 className="font-display text-3xl font-bold text-sky-950 md:text-4xl">
          {t("submit.title")}
        </h1>
        <p className="mt-2 text-sky-900/70">{t("submit.blurb")}</p>

        <div className="bhx-panel mt-6 p-5 md:p-6">
          <h2 className="font-display text-lg font-semibold text-sky-950">
            {t("submit.joinExisting")}
          </h2>
          <div className="mt-3">
            <TeamJoinForm />
          </div>
        </div>

        <div className="bhx-panel mt-6 p-5 md:p-6">
          <SubmissionForm mode="create" />
        </div>
      </main>
    </div>
  );
}
