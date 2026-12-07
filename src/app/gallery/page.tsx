"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { ProjectQr } from "@/components/project-qr";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n";
import type { SessionUser } from "@/lib/types";

type GalleryProject = {
  id: string;
  name: string;
  tagline: string;
  description: string;
  tags: string[];
  imageUrl?: string;
  imageUrls: string[];
  boothNumber?: string;
  websiteUrl?: string;
  githubUrl: string;
};

export default function GalleryPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [projects, setProjects] = useState<GalleryProject[]>([]);
  const [eventName, setEventName] = useState("BrébeufHx");
  const [loading, setLoading] = useState(true);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    Promise.all([
      fetch("/api/session").then((r) => r.json()),
      fetch("/api/gallery").then((r) => r.json()),
    ])
      .then(([session, gallery]) => {
        const nextUser = (session.user ?? null) as SessionUser | null;
        if (
          nextUser &&
          (nextUser.role === "admin" ||
            nextUser.role === "judge" ||
            nextUser.role === "participant" ||
            nextUser.role === "voter")
        ) {
          router.replace("/dashboard");
          return;
        }
        setUser(nextUser);
        setProjects(gallery.projects ?? []);
        if (gallery.event?.name) setEventName(gallery.event.name);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [router]);

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        <div className="mb-8 max-w-2xl">
          <p className="text-sm font-medium uppercase tracking-wide text-sky-700">
            {eventName}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-sky-950 md:text-4xl">
            {t("gallery.title")}
          </h1>
          <p className="mt-2 text-sky-900/70">{t("gallery.subtitle")}</p>
        </div>

        {loading ? (
          <p className="text-sky-800/70">{t("common.loading")}</p>
        ) : projects.length === 0 ? (
          <p className="rounded-xl border border-dashed border-sky-200 bg-white/60 px-4 py-10 text-center text-sky-800/70">
            {t("gallery.empty")}
          </p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => {
              const cover =
                project.imageUrl ||
                project.imageUrls[0] ||
                "/social-banner.webp";
              const projectUrl = `${origin}/projects/${project.id}`;
              return (
                <article
                  key={project.id}
                  className="overflow-hidden rounded-2xl border border-sky-100 bg-white/80 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <Link href={`/projects/${project.id}`} className="block">
                    <div
                      className="relative aspect-[16/10] bg-cover bg-center"
                      style={{
                        backgroundImage: `linear-gradient(180deg, rgba(3,105,161,0.05), rgba(3,105,161,0.35)), url(${cover})`,
                      }}
                    >
                      {project.boothNumber ? (
                        <Badge className="absolute left-3 top-3 bg-sky-700 text-white shadow">
                          {t("gallery.booth")} {project.boothNumber}
                        </Badge>
                      ) : null}
                    </div>
                  </Link>
                  <div className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-display text-lg font-semibold text-sky-950">
                          <Link href={`/projects/${project.id}`}>
                            {project.name}
                          </Link>
                        </h2>
                        <p className="mt-1 text-sm text-sky-900/70">
                          {project.tagline || project.description.slice(0, 100)}
                        </p>
                      </div>
                      {origin ? (
                        <ProjectQr
                          url={projectUrl}
                          label={project.boothNumber}
                          size={88}
                        />
                      ) : null}
                    </div>
                    {project.tags?.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {project.tags.slice(0, 4).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-sky-50 px-2 py-0.5 text-xs text-sky-800"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
