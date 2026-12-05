import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SubmissionForm } from "@/components/submission-form";
import { getSessionUser } from "@/lib/auth";
import { readDb } from "@/lib/db";

export default async function SubmitPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const db = await readDb();

  if (user.projectId) {
    redirect(`/projects/${user.projectId}/edit`);
  }

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-3xl px-4 py-8 md:px-6">
        <h1 className="font-display text-3xl font-bold text-sky-950 md:text-4xl">
          Submit your project
        </h1>
        <p className="mt-2 text-sky-900/70">
          Fill out everything you&apos;d put on Devpost — title, story, tags,
          tech, members, GitHub, optional video — directly here. Devpost is
          optional; if you already have one, import it below.
        </p>
        {db.event.phase !== "submission" && user.role !== "admin" && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Event phase is <strong>{db.event.phase}</strong>. Submissions may be
            closed — ask an organizer or switch to admin to demo creating one.
          </p>
        )}
        <div className="bhx-panel mt-6 p-5 md:p-6">
          <SubmissionForm mode="create" />
        </div>
      </main>
    </div>
  );
}
