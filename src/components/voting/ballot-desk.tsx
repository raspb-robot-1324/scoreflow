"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { cx } from "@/lib/cx";
import { useI18n } from "@/lib/i18n/client";
import { useAction } from "@/lib/use-action";
import { useBallotDraft } from "@/lib/use-ballot-draft";
import type { ProjectSummary } from "@/lib/views";
import { ProjectCard } from "../projects/project-card";
import { ProjectSearch, useProjectSearch } from "../projects/project-search";
import { PixelIcon } from "../ui/pixel-icon";

const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

export function BallotDesk({
  projects,
  saved,
  needed,
  ids,
  lostPick,
  readOnly,
}: {
  projects: ProjectSummary[];
  /** The ballot as cast, without projects that left the running. */
  saved: string[];
  needed: number;
  ids: { eventId: string; userId: string };
  /** A project on the cast ballot was disqualified or deleted. */
  lostPick: boolean;
  readOnly: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, run] = useAction();
  const { picks: stored, toggle, clearDraft } = useBallotDraft(ids, saved);
  /** Phones only: the list folds away so projects keep most of the screen. */
  const [unfolded, setUnfolded] = useState(false);
  const { query, setQuery, found } = useProjectSearch(projects);

  const byId = new Map(projects.map((p) => [p.id, p]));
  const picks = stored.filter((id) => byId.has(id)).slice(0, needed);
  const full = picks.length === needed;
  const cast = saved.length === needed && sameSet(picks, saved);

  const submit = () =>
    run(async () => {
      await api("PUT", "/api/votes", { projectIds: picks });
      clearDraft();
      toast.success(t("vote.saved"));
      router.refresh();
    });

  const state = cast
    ? t("vote.isIn")
    : full
      ? t(saved.length > 0 ? "vote.changed" : "vote.readyToCast")
      : t.count("vote.left", needed - picks.length);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
      <div className="grid gap-6">
        {lostPick && !full && (
          <p role="alert" className="win !p-4 font-semibold">
            {t("vote.lostPick")}
          </p>
        )}
        <ProjectSearch query={query} onChange={setQuery} total={projects.length} found={found.length} />
        <div className="grid gap-6 sm:grid-cols-2">
          {found.map((project) => {
            const picked = picks.includes(project.id);
            return (
              <ProjectCard
                key={project.id}
                project={project}
                action={
                  <button
                    type="button"
                    className={picked ? "btn btn-alt w-full" : "btn w-full"}
                    aria-pressed={picked}
                    aria-label={t(picked ? "vote.unpickName" : "vote.pickName", { name: project.name })}
                    aria-disabled={!picked && full}
                    onClick={() =>
                      picked || !full ? toggle(project.id) : toast.info(t("vote.fullHere"), { id: "full" })
                    }
                  >
                    {picked && <PixelIcon name="check" />}
                    {picked ? t("vote.picked") : t("vote.pick")}
                  </button>
                }
              />
            );
          })}
        </div>
      </div>

      <section
        aria-label={t("vote.ballot")}
        className="win sticky bottom-[calc(var(--task)+12px)] z-30 lg:bottom-auto lg:top-[calc(var(--nav)+20px)]"
      >
        <header className="win-bar">
          <h2 className="win-title">
            {t("vote.ballot")} {picks.length}/{needed}
          </h2>
          <button
            type="button"
            className="win-min grid place-items-center text-ink lg:hidden"
            aria-expanded={unfolded}
            aria-label={t(unfolded ? "vote.fold" : "vote.unfold")}
            onClick={() => setUnfolded(!unfolded)}
          >
            <PixelIcon name={unfolded ? "minus" : "plus"} />
          </button>
        </header>
        <div className="p-2.5 lg:p-5">
          <p role="status" className="leading-snug max-lg:sr-only">
            {state}
          </p>
          <ol className={cx("sheet rows mb-2.5 lg:my-4 lg:block", !unfolded && "max-lg:hidden")}>
            {Array.from({ length: needed }, (_, slot) => {
              const project = byId.get(picks[slot]);
              return (
                <li key={slot} className="flex min-h-[46px] items-center gap-2 pl-3 lg:min-h-[52px]">
                  <span className={project ? "flex-1 truncate font-semibold" : "flex-1 text-dim"}>
                    {project ? project.name : t("vote.slot")}
                  </span>
                  {project && (
                    <button
                      type="button"
                      className="grid w-11 flex-none place-items-center self-stretch hover:bg-stop hover:text-white"
                      aria-label={t("vote.unpickName", { name: project.name })}
                      onClick={() => toggle(project.id)}
                    >
                      <PixelIcon name="cross" />
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            className="btn w-full"
            disabled={!full || cast || pending || readOnly}
            onClick={submit}
          >
            {cast && <PixelIcon name="check" />}
            {pending
              ? t("common.working")
              : cast
                ? t("vote.done")
                : !full
                  ? t("vote.pickMore", { n: needed - picks.length })
                  : saved.length > 0
                  ? t("vote.update")
                  : t("vote.cast")}
          </button>
        </div>
      </section>
    </div>
  );
}
