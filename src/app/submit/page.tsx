import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SubmissionForm } from "@/components/submission-form";
import { TeamJoinForm } from "@/components/team-join-form";
import { getSessionUser } from "@/lib/auth";
import { getUserEvent, readDb } from "@/lib/db";

export default async function SubmitPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "unassigned") redirect("/join");
  if (user.role !== "participant" && user.role !== "admin") {
    redirect("/dashboard");
  }
  if (user.projectId) redirect(`/projects/${user.projectId}/edit`);

  const db = await readDb();
  const event = getUserEvent(db, user);

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-3xl px-4 py-8 md:px-6">
        <h1 className="font-display text-3xl font-bold text-sky-950 md:text-4xl">
          Submit your project
        </h1>
        <p className="mt-2 text-sky-900/70">
          Presenting track only. Fill the Devpost-style write-up here. Peer
          voting is done by a different track.
        </p>
        {event?.phase !== "submission" && user.role !== "admin" && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Event phase is <strong>{event?.phase}</strong>. Submissions may be
            closed.
          </p>
        )}

        <div className="bhx-panel mt-6 p-5 md:p-6">
          <h2 className="font-display text-lg font-semibold text-sky-950">
            Or join an existing team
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
