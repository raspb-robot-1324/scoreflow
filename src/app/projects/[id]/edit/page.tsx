import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SubmissionForm } from "@/components/submission-form";
import { getSessionUser } from "@/lib/auth";
import { getEvent, getProject, readDb } from "@/lib/db";

export default async function EditProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const db = await readDb();
  const project = getProject(db, id);
  if (!project) {
    return (
      <div className="min-h-screen">
        <SiteHeader user={user} />
        <main className="mx-auto max-w-3xl px-4 py-16 md:px-6">
          <div className="bhx-panel p-6 md:p-8">
            <h1 className="font-display text-3xl font-bold text-sky-950">
              Project not found
            </h1>
            <Link
              href="/dashboard"
              className="mt-6 inline-flex rounded-full bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
            >
              Back to projects
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const event = getEvent(db, project.eventId);
  const canEdit =
    user.role === "admin" ||
    (project.memberIds.includes(user.id) && event?.phase === "submission");
  if (!canEdit) {
    redirect(`/projects/${id}`);
  }

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-3xl px-4 py-8 md:px-6">
        <Link href={`/projects/${id}`} className="text-sm text-sky-700 hover:underline">
          ← Back to project
        </Link>
        <h1 className="mt-3 font-display text-3xl font-bold text-sky-950">
          Edit submission
        </h1>
        <p className="mt-2 text-sky-900/70">
          Update your on-platform write-up. Optional Devpost import can refill
          empty fields from an external page.
        </p>
        <div className="bhx-panel mt-6 p-5 md:p-6">
          <SubmissionForm mode="edit" project={project} />
        </div>
      </main>
    </div>
  );
}
