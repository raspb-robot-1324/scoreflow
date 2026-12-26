"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { fold } from "@/lib/text";
import type { ProjectSummary } from "@/lib/views";

export function useProjectSearch<T extends ProjectSummary>(projects: T[]) {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const index = useMemo(
    () =>
      projects.map((p) =>
        fold([p.name, p.tagline, p.boothNumber, ...p.team, ...p.tags, ...p.builtWith].join(" ")),
      ),
    [projects],
  );
  const words = fold(deferred).split(/\s+/).filter(Boolean);
  const found = projects.filter((_, i) => words.every((word) => index[i].includes(word)));
  return { query, setQuery, found };
}

/** Search only earns its place once scrolling gets tedious. */
const WORTH_SEARCHING = 7;

export function ProjectSearch({
  query,
  onChange,
  total,
  found,
}: {
  query: string;
  onChange: (query: string) => void;
  total: number;
  found: number;
}) {
  const { t } = useI18n();
  if (total < WORTH_SEARCHING) return null;
  return (
    <div className="win flex flex-wrap items-center gap-x-4 gap-y-2 !p-3">
      <input
        type="search"
        value={query}
        onChange={(event) => onChange(event.target.value)}
        aria-label={t("projects.search")}
        placeholder={t("projects.search")}
        className="field flex-1 basis-[260px]"
      />
      <p role="status" className="px-1 font-semibold">
        {query.trim() && found === 0 ? t("projects.none") : t.count("projects.count", found)}
      </p>
    </div>
  );
}
