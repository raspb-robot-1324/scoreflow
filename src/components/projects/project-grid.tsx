"use client";

import type { ProjectSummary } from "@/lib/views";
import { ProjectCard } from "./project-card";
import { ProjectSearch, useProjectSearch } from "./project-search";

export function ProjectGrid({
  projects,
  marks,
}: {
  projects: ProjectSummary[];
  marks: Record<string, string>;
}) {
  const { query, setQuery, found } = useProjectSearch(projects);
  return (
    <>
      <ProjectSearch query={query} onChange={setQuery} total={projects.length} found={found.length} />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {found.map((project) => (
          <ProjectCard key={project.id} project={project} mark={marks[project.id]} />
        ))}
      </div>
    </>
  );
}
