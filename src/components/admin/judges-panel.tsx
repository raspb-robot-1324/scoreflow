"use client";

import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/client";
import { PixelIcon } from "../ui/pixel-icon";
import { Window } from "../ui/window";
import { Row } from "./row";
import { useAdmin } from "./use-admin";

export type AdminJudge = { id: string; name: string; organizer: boolean; assigned: string[]; done: string[] };
type ProjectOption = { id: string; name: string; booth?: string };

/** What most projects have now, so the field shows what is in place. */
function usualCount(counts: number[]): number | undefined {
  const times = (n: number) => counts.filter((count) => count === n).length;
  return [...new Set(counts)].filter((n) => n > 0).sort((a, b) => times(b) - times(a))[0];
}

export function JudgesPanel({
  judges,
  projects,
}: {
  judges: AdminJudge[];
  projects: ProjectOption[];
}) {
  const { t } = useI18n();
  const { run, refresh, pending } = useAdmin();
  const real = judges.filter((j) => !j.organizer).length;
  const count = (id: string) => judges.filter((j) => j.assigned.includes(id)).length;
  const uncovered = projects.filter((p) => count(p.id) === 0);
  const [perProject, setPerProject] = useState(
    () => usualCount(projects.map((p) => count(p.id))) ?? Math.min(3, Math.max(1, real)),
  );

  const shareOut = () =>
    run(async () => {
      const result = await api<{ perProject: number; above: number }>("POST", "/api/admin", {
        action: "distributeJudges",
        perProject,
      });
      toast.success(
        t.count("judges.shared", result.perProject),
        result.above > 0 ? { description: t.count("judges.above", result.above) } : undefined,
      );
      refresh();
    });

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
      <Window title={t("role.judge.many")}>
        {judges.length === 0 ? (
          <p>{t("judges.none")}</p>
        ) : (
          <ul className="sheet rows">
            {judges.map((judge) => (
              <JudgeRow key={judge.id} judge={judge} projects={projects} />
            ))}
          </ul>
        )}
      </Window>
      <div className="grid gap-6 max-lg:row-start-1">
        <Window title={t("judges.share")}>
          <p className="leading-snug">{t("judges.shareText")}</p>
          <div className="mt-4 flex items-end gap-2.5">
            <label className="flex-1">
              <span className="mb-1.5 block font-semibold">{t("judges.per")}</span>
              <input
                type="number"
                min={1}
                max={Math.max(1, real)}
                className="field"
                value={perProject}
                onChange={(event) => setPerProject(Math.max(1, Math.min(20, event.target.valueAsNumber || 1)))}
              />
            </label>
            <button
              type="button"
              className="btn"
              disabled={pending || real === 0 || projects.length === 0}
              onClick={shareOut}
            >
              {t("judges.shareSubmit")}
            </button>
          </div>
          {perProject > real && real > 0 && (
            <p className="mt-2.5 font-semibold leading-snug">{t.count("judges.tooFew", real)}</p>
          )}
        </Window>
        {uncovered.length > 0 && (
          <Window title={t("judges.uncovered")}>
            <ul className="sheet rows">
              {uncovered.map((project) => (
                <li key={project.id} className="px-3 py-2 font-semibold leading-snug">
                  {project.name}
                </li>
              ))}
            </ul>
          </Window>
        )}
      </div>
    </div>
  );
}

function JudgeRow({ judge, projects }: { judge: AdminJudge; projects: ProjectOption[] }) {
  const { t } = useI18n();
  const { act, pending } = useAdmin();
  const mine = projects.filter((p) => judge.assigned.includes(p.id));
  const others = projects.filter((p) => !judge.assigned.includes(p.id));
  const label = (p: ProjectOption) => (p.booth ? `${p.booth} · ${p.name}` : p.name);
  return (
    <Row
      name={judge.name}
      summary={judge.organizer ? t("role.admin") : undefined}
      aside={
        judge.assigned.length === 0
          ? t("judges.nothing")
          : t("judge.doneOf", { done: judge.done.length, total: judge.assigned.length })
      }
    >
      {mine.length > 0 && (
        <ul className="sheet rows mb-3">
          {mine.map((project) => (
            <li key={project.id} className="flex items-center gap-3 pl-3">
              <span className="flex-1 py-2 leading-snug">{label(project)}</span>
              {judge.done.includes(project.id) && <PixelIcon name="check" className="text-go" />}
              <button
                type="button"
                className="grid w-11 flex-none place-items-center self-stretch hover:bg-stop hover:text-white"
                aria-label={t("judges.unassign", { project: project.name, judge: judge.name })}
                disabled={pending}
                onClick={() => act({ action: "unassignJudge", judgeId: judge.id, projectId: project.id })}
              >
                <PixelIcon name="cross" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <select
          className="field"
          aria-label={t("judges.assign", { judge: judge.name })}
          value=""
          disabled={pending}
          onChange={(event) =>
            act({ action: "assignJudge", judgeId: judge.id, projectId: event.target.value })
          }
        >
          <option value="" disabled>
            {t("judges.add")}
          </option>
          {others.map((project) => (
            <option key={project.id} value={project.id}>
              {label(project)}
            </option>
          ))}
        </select>
      )}
    </Row>
  );
}
