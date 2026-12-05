import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { CheckDetails } from "@/components/check-badges";
import { RevalidateButton } from "@/components/revalidate-button";
import { ProjectMedia } from "@/components/project-media";
import { Badge } from "@/components/ui/badge";
import { getSessionUser } from "@/lib/auth";
import { getEvent, getProject, readDb } from "@/lib/db";
import { canSeeModeration } from "@/lib/visibility";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  const { id } = await params;
  const db = await readDb();
  const project = getProject(db, id);
  // Soft 404 — avoid next/navigation notFound(), which can trip a Next 16
  // Turbopack performance.measure TypeError in development.
  if (!project) {
    return (
      <div className="min-h-screen">
        <SiteHeader user={user} />
        <main className="mx-auto max-w-3xl px-4 py-16 md:px-6">
          <div className="bhx-panel p-6 md:p-8">
            <h1 className="font-display text-3xl font-bold text-sky-950">
              Project not found
            </h1>
            <p className="mt-3 text-sky-900/70">
              That submission isn&apos;t in this event, or the link is wrong.
            </p>
            <Link
              href={user ? "/dashboard" : "/gallery"}
              className="mt-6 inline-flex rounded-full bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
            >
              Back to {user ? "projects" : "gallery"}
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const members = db.users.filter((u) => project.memberIds.includes(u.id));
  const event = getEvent(db, project.eventId);
  const canEdit =
    !!user &&
    (user.role === "admin" ||
      (project.memberIds.includes(user.id) && event?.phase === "submission"));
  const showModeration = canSeeModeration(user);

  const sections = [
    { title: "About", body: project.description },
    { title: "Inspiration", body: project.inspiration },
    { title: "How we built it", body: project.howWeBuilt },
    { title: "Challenges", body: project.challenges },
    { title: "Accomplishments", body: project.accomplishments },
    { title: "What's next", body: project.whatsNext },
  ].filter((s) => s.body?.trim());

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-4xl px-4 py-8 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={
              user &&
              (user.role === "admin" ||
                user.role === "judge" ||
                user.role === "participant" ||
                user.role === "voter")
                ? "/dashboard"
                : "/gallery"
            }
            className="text-sm text-sky-700 hover:underline"
          >
            ← Back to{" "}
            {user &&
            (user.role === "admin" ||
              user.role === "judge" ||
              user.role === "participant" ||
              user.role === "voter")
              ? "projects"
              : "gallery"}
          </Link>
          {canEdit && (
            <Link
              href={`/projects/${project.id}/edit`}
              className="rounded-full bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800"
            >
              Edit submission
            </Link>
          )}
        </div>

        <div className="bhx-panel mt-4 p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-3xl font-bold text-sky-950">
                {project.name}
              </h1>
              <p className="mt-1 text-sky-800/75">{project.tagline}</p>
            </div>
            {showModeration ? (
              <div className="flex flex-wrap gap-2">
                {project.vetoed && (
                  <Badge className="bg-rose-600 text-white">Vetoed</Badge>
                )}
                {project.aiFlagged && (
                  <Badge className="bg-amber-500 text-white">AI flagged</Badge>
                )}
              </div>
            ) : null}
          </div>

          <ProjectMedia
            projectId={project.id}
            name={project.name}
            boothNumber={project.boothNumber}
            imageUrl={project.imageUrl}
            imageUrls={project.imageUrls}
          />

          {(project.tags.length > 0 || project.builtWith.length > 0) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {project.tags.map((tag) => (
                <Badge
                  key={`tag-${tag}`}
                  variant="outline"
                  className="border-sky-200 bg-sky-50 text-sky-800"
                >
                  #{tag}
                </Badge>
              ))}
              {project.builtWith.map((tech) => (
                <Badge
                  key={`tech-${tech}`}
                  variant="outline"
                  className="border-cyan-200 bg-cyan-50 text-cyan-900"
                >
                  {tech}
                </Badge>
              ))}
            </div>
          )}

          {showModeration && (project.vetoReason || project.aiFlagNote) ? (
            <div className="mt-4 space-y-2">
              {project.vetoReason && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                  Veto: {project.vetoReason}
                </p>
              )}
              {project.aiFlagNote && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  AI flag: {project.aiFlagNote}
                </p>
              )}
            </div>
          ) : null}

          <div className="mt-6 space-y-5">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 className="font-display text-lg font-semibold text-sky-950">
                  {section.title}
                </h2>
                <p className="mt-1 whitespace-pre-wrap text-sky-900/80">
                  {section.body}
                </p>
              </section>
            ))}
          </div>

          <div className="mt-6 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-3 text-sky-900 hover:border-sky-400"
            >
              <p className="font-medium">GitHub</p>
              <p className="mt-1 truncate text-xs text-sky-700/70">
                {project.githubUrl}
              </p>
            </a>
            {project.websiteUrl ? (
              <a
                href={project.websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-3 text-sky-900 hover:border-sky-400"
              >
                <p className="font-medium">Website</p>
                <p className="mt-1 truncate text-xs text-sky-700/70">
                  {project.websiteUrl}
                </p>
              </a>
            ) : (
              <div className="rounded-xl border border-dashed border-sky-200 px-3 py-3 text-sky-700/60">
                No website link
              </div>
            )}
            {project.videoUrl ? (
              <a
                href={project.videoUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-3 text-sky-900 hover:border-sky-400"
              >
                <p className="font-medium">Video</p>
                <p className="mt-1 truncate text-xs text-sky-700/70">
                  {project.videoUrl}
                </p>
              </a>
            ) : (
              <div className="rounded-xl border border-dashed border-sky-200 px-3 py-3 text-sky-700/60">
                No demo video
              </div>
            )}
            {project.devpostUrl ? (
              <a
                href={project.devpostUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-3 text-sky-900 hover:border-sky-400"
              >
                <p className="font-medium">Devpost mirror</p>
                <p className="mt-1 truncate text-xs text-sky-700/70">
                  {project.devpostUrl}
                </p>
              </a>
            ) : (
              <div className="rounded-xl border border-dashed border-sky-200 px-3 py-3 text-sky-700/60">
                No Devpost mirror
              </div>
            )}
          </div>

          {showModeration ? (
            <div className="mt-8">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-semibold text-sky-950">
                  Ship checks
                </h2>
                <RevalidateButton projectId={project.id} />
              </div>
              <CheckDetails checks={project.checks} />
            </div>
          ) : null}

          <div className="mt-8">
            <h2 className="font-display text-xl font-semibold text-sky-950">
              Team
            </h2>
            <ul className="mt-3 space-y-1 text-sm text-sky-900/75">
              {members.map((m) => (
                <li key={m.id}>
                  {m.name}
                  {user ? ` · ${m.email}` : ""}
                </li>
              ))}
              {project.memberNames.map((name) => (
                <li key={name}>{name} · listed on write-up</li>
              ))}
            </ul>
            {user && (user.role === "admin" || project.memberIds.includes(user.id)) ? (
              <p className="mt-3 text-xs text-sky-700/60">
                Join code: <span className="font-mono">{project.joinCode}</span>
              </p>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}
