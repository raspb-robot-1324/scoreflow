"use client";

import type { ProjectSummary } from "@/lib/views";
import { ProjectCard } from "../projects/project-card";
import { ProjectSearch, useProjectSearch } from "../projects/project-search";
import { PrizeButton } from "./prize-button";

export function PrizeDesk({
  projects,
  current,
  readOnly,
}: {
  projects: ProjectSummary[];
  current: { id: string; name: string } | null;
  readOnly: boolean;
}) {
  const { query, setQuery, found } = useProjectSearch(projects);
  return (
    <>
      <ProjectSearch query={query} onChange={setQuery} total={projects.length} found={found.length} />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {found.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            action={
              <PrizeButton
                project={{ id: project.id, name: project.name }}
                current={current}
                readOnly={readOnly}
                className="w-full"
              />
            }
          />
        ))}
      </div>
    </>
  );
}
