"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/client";
import type { ProjectSummary } from "@/lib/views";
import { Cover } from "./cover";

export function BoothTag({ booth }: { booth?: string }) {
  const { t } = useI18n();
  if (!booth) return null;
  return (
    <span className="flex-none border-2 border-ink bg-ui px-2 font-px text-[21px] leading-[1.05] text-ink">
      <span className="sr-only">{t("booth.label")} </span>
      {booth}
    </span>
  );
}

/** A project as a window on the desktop. The whole window opens it. */
export function ProjectCard({
  project,
  mark,
  action,
}: {
  project: ProjectSummary;
  /** A short state, like "Scored". */
  mark?: string;
  /** Sits above the link, so it can be pressed on its own. */
  action?: React.ReactNode;
}) {
  return (
    <article className="win group relative flex flex-col">
      <header className="win-bar">
        <h2 className="win-title">
          <Link
            href={`/projects/${project.id}`}
            className="no-underline after:absolute after:inset-0 after:z-10 focus-visible:outline-0 focus-visible:after:outline focus-visible:after:outline-3 focus-visible:after:outline-offset-[6px] focus-visible:after:outline-ink"
          >
            {project.name}
          </Link>
        </h2>
        <BoothTag booth={project.boothNumber} />
      </header>
      <div className="relative mt-1.5 aspect-[2/1] overflow-hidden sm:aspect-[16/10] border-3 border-ink bg-night">
        <Cover
          id={project.id}
          name={project.name}
          src={project.cover}
          sizes="(min-width: 1100px) 380px, (min-width: 700px) 50vw, 100vw"
        />
        {mark && (
          <span className="absolute right-0 top-0 border-b-3 border-l-3 border-ink bg-white px-2.5 py-0.5 text-[15px] font-semibold">
            {mark}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-2.5 pb-2 pt-3">
        {project.tagline && <p className="font-semibold leading-snug">{project.tagline}</p>}
        <p className="mt-1 text-[15px] leading-snug text-dim">{project.team.join(", ")}</p>
        {action && <div className="relative z-20 mt-auto pt-3">{action}</div>}
      </div>
    </article>
  );
}
