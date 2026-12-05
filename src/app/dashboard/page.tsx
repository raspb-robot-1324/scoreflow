import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { CheckBadges } from "@/components/check-badges";
import { Badge } from "@/components/ui/badge";
import { getSessionUser } from "@/lib/auth";
import { readDb } from "@/lib/db";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const db = await readDb();

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-sky-700/70">
              BrébeufHx 10.0 · {db.event.phase}
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-sky-950 md:text-4xl">
              Project gallery
            </h1>
            <p className="mt-2 max-w-2xl text-sky-900/70">
              Each project is checked for a public GitHub repo, Devpost page,
              optional live website, and CI/lint signals to help judges ship-check
              faster.
            </p>
          </div>
          {user.role === "participant" && (
            <Link
              href="/vote"
              className="rounded-full bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-sky-800"
            >
              Cast peer votes
            </Link>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {db.projects.map((project) => {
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
                    <h2 className="font-display text-xl font-semibold text-sky-950">
                      {project.name}
                    </h2>
                    <p className="mt-1 text-sm text-sky-800/75">{project.tagline}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {project.vetoed && (
                      <Badge className="bg-rose-600 text-white">Vetoed</Badge>
                    )}
                    {project.aiFlagged && (
                      <Badge className="bg-amber-500 text-white">AI flagged</Badge>
                    )}
                  </div>
                </div>
                <p className="mt-3 line-clamp-2 text-sm text-sky-900/65">
                  {project.description}
                </p>
                <div className="mt-4">
                  <CheckBadges checks={project.checks} compact />
                </div>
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
