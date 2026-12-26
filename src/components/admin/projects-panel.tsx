"use client";

import Link from "next/link";
import { useState } from "react";
import { cx } from "@/lib/cx";
import { useI18n } from "@/lib/i18n/client";
import { fold } from "@/lib/text";
import type { Moderation, ProjectSummary } from "@/lib/views";
import { CheckLine } from "../projects/staff-panel";
import { Confirm } from "../ui/confirm";
import { TextField } from "../ui/field";
import { Window } from "../ui/window";
import { Row } from "./row";
import { useAdmin } from "./use-admin";

export type AdminProject = ProjectSummary & { info: Moderation; judges: number; joinCode: string };

export function ProjectsPanel({ projects }: { projects: AdminProject[] }) {
  const { t } = useI18n();
  const { act, pending } = useAdmin();
  const [query, setQuery] = useState("");
  const words = fold(query).split(/\s+/).filter(Boolean);
  const shown = projects.filter((p) => {
    const text = fold([p.name, p.boothNumber, ...p.team].join(" "));
    return words.every((word) => text.includes(word));
  });
  const unnumbered = projects.filter((p) => !p.boothNumber).length;

  return (
    <Window title={t("nav.projects")}>
      <div className="mb-4 flex flex-wrap gap-2.5">
        <input
          type="search"
          className="field flex-1 basis-[230px]"
          placeholder={t("admin.searchProjects")}
          aria-label={t("admin.searchProjects")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {unnumbered > 0 && (
          <button
            type="button"
            className="btn"
            disabled={pending}
            onClick={() => act({ action: "numberBooths" }, t("booths.numbered"))}
          >
            {t.count("booths.number", unnumbered)}
          </button>
        )}
        <Link href="/admin/signs" className="btn btn-alt">
          {t("signs.title")}
        </Link>
      </div>
      {shown.length === 0 ? (
        <p>{projects.length === 0 ? t("projects.empty.text") : t("projects.none")}</p>
      ) : (
        <ul className="sheet rows">
          {shown.map((project) => (
            <ProjectRow key={project.id} project={project} />
          ))}
        </ul>
      )}
    </Window>
  );
}

function BoothInput({ project }: { project: AdminProject }) {
  const { t } = useI18n();
  const { act } = useAdmin();
  const saved = project.boothNumber ?? "";
  const [value, setValue] = useState(saved);
  const [seen, setSeen] = useState(saved);
  if (saved !== seen) {
    setSeen(saved);
    setValue(saved);
  }
  async function save() {
    if (value.trim() === saved) return;
    const ok = await act({ action: "setBooth", projectId: project.id, booth: value });
    if (!ok) setValue(saved);
  }
  return (
    <input
      className={cx("field !min-h-[42px] !w-[66px] flex-none !px-1 !py-1 text-center !font-px !text-[25px] !leading-none")}
      aria-label={t("booth.for", { name: project.name })}
      placeholder="?"
      value={value}
      maxLength={12}
      onChange={(event) => setValue(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") setValue(saved);
      }}
    />
  );
}

function ProjectRow({ project }: { project: AdminProject }) {
  const { t } = useI18n();
  const { act, pending } = useAdmin();
  const [note, setNote] = useState("");
  const { info } = project;
  const base = { projectId: project.id };
  const problems = [
    info.vetoed && t("mark.disqualified"),
    info.aiFlagged && t("admin.aiFlagged"),
    info.missing.length > 0 && t("admin.incomplete"),
    (info.checks.github.status === "fail" || info.checks.website.status === "fail") && t("admin.brokenLink"),
  ].filter(Boolean);

  return (
    <Row
      name={project.name}
      lead={<BoothInput project={project} />}
      summary={project.team.join(", ") || t("project.noTeam")}
      aside={
        <>
          {problems.map((problem) => (
            <span key={String(problem)} className="block text-stop">
              {problem}
            </span>
          ))}
          <span className="block font-normal text-dim">{t.count("admin.judges", project.judges)}</span>
        </>
      }
    >
      <ul className="sheet rows mb-4">
        <CheckLine label={t("check.github")} check={info.checks.github} />
        <CheckLine label={t("check.website")} check={info.checks.website} />
        {info.missing.length > 0 && (
          <li className="px-3 py-2.5 leading-snug">
            <b>{t("staff.missing")}</b>{" "}
            {info.missing.map((item) => t(`field.${item}`).toLowerCase()).join(", ")}
          </li>
        )}
        <li className="px-3 py-2.5 leading-snug">
          <b>{t("team.code")}</b> {project.joinCode}
        </li>
        {info.vetoed && info.vetoReason && (
          <li className="px-3 py-2.5 leading-snug">
            <b>{t("mark.disqualified")}</b> {info.vetoReason}
          </li>
        )}
        {info.aiFlagged && info.aiFlagNote && (
          <li className="px-3 py-2.5 leading-snug">
            <b>{t("staff.aiFlag")}</b> {info.aiFlagNote}
          </li>
        )}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Link href={`/projects/${project.id}`} className="btn btn-alt btn-sm">
          {t("admin.open")}
        </Link>
        <Link href={`/projects/${project.id}/edit`} className="btn btn-alt btn-sm">
          {t("project.edit")}
        </Link>
        {info.aiFlagged ? (
          <button
            type="button"
            className="btn btn-alt btn-sm"
            disabled={pending}
            onClick={() => act({ action: "setAiFlag", ...base, flagged: false })}
          >
            {t("ai.remove")}
          </button>
        ) : (
          <Confirm
            trigger={
              <button type="button" className="btn btn-alt btn-sm">
                {t("ai.add")}
              </button>
            }
            title={t("ai.add")}
            action={t("ai.submit")}
            onOpen={() => setNote("")}
            onConfirm={() => act({ action: "setAiFlag", ...base, flagged: true, note })}
          >
            <p>{t("ai.text")}</p>
            <TextField label={t("ai.note")} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
          </Confirm>
        )}
        {info.vetoed ? (
          <button
            type="button"
            className="btn btn-alt btn-sm"
            disabled={pending}
            onClick={() => act({ action: "setVeto", ...base, vetoed: false })}
          >
            {t("veto.undo")}
          </button>
        ) : (
          <Confirm
            trigger={
              <button type="button" className="btn btn-alt btn-sm">
                {t("veto.open")}
              </button>
            }
            title={t("veto.title", { name: project.name })}
            action={t("veto.submit")}
            danger
            onOpen={() => setNote("")}
            onConfirm={() => act({ action: "setVeto", ...base, vetoed: true, reason: note })}
          >
            <p>{t("veto.text")}</p>
            <TextField label={t("veto.reason")} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
          </Confirm>
        )}
        <Confirm
          trigger={
            <button type="button" className="btn btn-alt btn-sm">
              {t("delete.open")}
            </button>
          }
          title={t("delete.title", { name: project.name })}
          action={t("delete.submit")}
          danger
          onConfirm={() => act({ action: "deleteProject", ...base }, t("delete.done"))}
        >
          <p>{t("delete.text")}</p>
        </Confirm>
      </div>
    </Row>
  );
}
