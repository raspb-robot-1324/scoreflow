"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { fold } from "@/lib/text";
import { MIN_THEMES } from "@/lib/themes";
import type { EventPhase, Theme, ThemesStatus } from "@/lib/types";
import { Confirm } from "../ui/confirm";
import { TextField } from "../ui/field";
import { PixelIcon } from "../ui/pixel-icon";
import { Window } from "../ui/window";
import { Row } from "./row";
import { useAdmin } from "./use-admin";

export type AdminTeam = {
  id: string;
  name: string;
  members: string[];
  joinCode: string;
  /** Its name, once they've created it. */
  project?: string;
  theme?: { id: string; previousId?: string; carried: boolean; by?: string };
};

export function TeamsPanel({
  teams,
  themes,
  status,
  phase,
  teamless,
}: {
  teams: AdminTeam[];
  themes: Theme[];
  status: ThemesStatus;
  phase: EventPhase;
  teamless: number;
}) {
  const { t, locale } = useI18n();
  const [query, setQuery] = useState("");
  const nameOf = (id?: string) => {
    const theme = themes.find((one) => one.id === id);
    return theme && (locale === "fr" ? theme.nameFr : theme.nameEn);
  };
  const words = fold(query).split(/\s+/).filter(Boolean);
  const shown = teams.filter((team) => {
    const text = fold([team.name, team.project, nameOf(team.theme?.id), ...team.members].join(" "));
    return words.every((word) => text.includes(word));
  });

  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* A new list from the server starts the form over; teams drawing doesn't. */}
        <ThemesWindow
          key={JSON.stringify(themes)}
          themes={themes}
          teamsOn={(id) => teams.filter((team) => team.theme?.id === id).length}
        />
        <ReleaseWindow
          status={status}
          phase={phase}
          teamless={teamless}
          teams={teams.length}
          drawn={teams.filter((team) => team.theme).length}
        />
      </div>
      <Window title={t("tab.teams")}>
        <input
          type="search"
          className="field mb-4"
          placeholder={t("teams.search")}
          aria-label={t("teams.search")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {shown.length === 0 ? (
          <p>{t(teams.length === 0 ? "teams.empty" : "projects.none")}</p>
        ) : (
          <ul className="sheet rows">
            {shown.map((team) => (
              <TeamRow key={team.id} team={team} theme={nameOf(team.theme?.id)} before={nameOf(team.theme?.previousId)} />
            ))}
          </ul>
        )}
      </Window>
    </>
  );
}

/** The button that unlocks every team's draw. */
function ReleaseWindow({
  status,
  phase,
  teamless,
  teams,
  drawn,
}: {
  status: ThemesStatus;
  phase: EventPhase;
  teamless: number;
  teams: number;
  drawn: number;
}) {
  const { t } = useI18n();
  const { act, pending } = useAdmin();
  return (
    <Window title={t("release.title")} className="max-lg:row-start-1">
      <p className="flex items-baseline gap-3 font-px text-[34px] leading-[0.95] text-deep">
        {t(`release.${status}`)}
      </p>
      <p className="mt-2 leading-snug">{t(`release.${status}.text`, { min: MIN_THEMES })}</p>
      {status === "soon" && phase === "draft" && <p className="mt-2 leading-snug">{t("release.early")}</p>}
      {status !== "off" && (
        <p className="mt-2 leading-snug text-dim">{t("release.count", { drawn, teams })}</p>
      )}
      <div className="mt-4">
        {status === "open" ? (
          <button
            type="button"
            className="btn btn-alt btn-sm"
            disabled={pending}
            onClick={() => act({ action: "releaseThemes", released: false }, t("release.paused"))}
          >
            {t("release.pause")}
          </button>
        ) : (
          <Confirm
            trigger={
              <button type="button" className="btn w-full" disabled={status === "off" || pending}>
                {t("release.submit")}
              </button>
            }
            title={t("release.submit")}
            action={t("release.confirm")}
            onConfirm={() => act({ action: "releaseThemes", released: true }, t("release.done"))}
          >
            <p>{t("release.effect")}</p>
            {teamless > 0 && (
              <p className="flex gap-3 leading-snug">
                <PixelIcon name="warn" className="mt-1 text-blue" />
                {t.count("warn.withoutTeam", teamless)}
              </p>
            )}
          </Confirm>
        )}
      </div>
    </Window>
  );
}

type Draft = Theme & { key: string };
const FIELDS = ["nameFr", "nameEn", "textFr", "textEn"] as const;
const toDraft = (themes: Theme[]): Draft[] => themes.map((theme) => ({ ...theme, key: theme.id }));
let added = 0;

function ThemesWindow({ themes, teamsOn }: { themes: Theme[]; teamsOn: (id: string) => number }) {
  const { t, locale } = useI18n();
  const { act, pending } = useAdmin();
  const [drafts, setDrafts] = useState(() => toDraft(themes));
  const changed = JSON.stringify(drafts) !== JSON.stringify(toDraft(themes));
  const valid = drafts.every((draft) => draft.nameFr.trim() && draft.nameEn.trim());

  return (
    <Window title={t("themes.title")}>
      <p className="mb-5 max-w-[68ch] leading-snug">{t("themes.text")}</p>
      {drafts.length > 0 && (
        <ul className="grid gap-4">
          {drafts.map((draft) => {
            const count = teamsOn(draft.id);
            const name = locale === "fr" ? draft.nameFr : draft.nameEn;
            return (
              <li key={draft.key} className="sheet grid gap-3.5 p-4 sm:grid-cols-2">
                {FIELDS.map((field) => (
                  <TextField
                    key={field}
                    label={t(`themes.${field}`)}
                    value={draft[field]}
                    maxLength={field.startsWith("name") ? 60 : 200}
                    onChange={(event) =>
                      setDrafts((list) =>
                        list.map((d) => (d.key === draft.key ? { ...d, [field]: event.target.value } : d)),
                      )
                    }
                  />
                ))}
                <div className="flex items-center justify-between gap-3 sm:col-span-2">
                  <p className="text-[15px] text-dim">{t.count("themes.teams", count)}</p>
                  {count === 0 && (
                    <button
                      type="button"
                      className="btn btn-alt btn-sm"
                      aria-label={t("rubric.removeName", { name })}
                      onClick={() => setDrafts((list) => list.filter((d) => d.key !== draft.key))}
                    >
                      {t("rubric.remove")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-5 flex flex-wrap gap-2.5">
        <button
          type="button"
          className="btn"
          disabled={!valid || !changed || pending}
          onClick={() =>
            act(
              {
                action: "setThemes",
                themes: drafts.map(({ id, nameFr, nameEn, textFr, textEn }) => ({ id, nameFr, nameEn, textFr, textEn })),
              },
              t("themes.saved"),
            )
          }
        >
          {pending ? t("common.working") : t("common.save")}
        </button>
        <button
          type="button"
          className="btn btn-alt"
          onClick={() => {
            added += 1;
            const key = `new-${added}`;
            setDrafts((list) => [...list, { id: "", key, nameFr: "", nameEn: "", textFr: "", textEn: "" }]);
          }}
        >
          <PixelIcon name="plus" />
          {t("themes.add")}
        </button>
        {changed && (
          <button type="button" className="px-2 underline" onClick={() => setDrafts(toDraft(themes))}>
            {t("rubric.undo")}
          </button>
        )}
      </div>
    </Window>
  );
}

function TeamRow({ team, theme, before }: { team: AdminTeam; theme?: string; before?: string }) {
  const { t } = useI18n();
  const { act } = useAdmin();
  const notes = [
    team.theme?.carried && t("teams.carried"),
    before && t("teams.before", { name: before }),
    team.theme?.by && t("teams.by", { name: team.theme.by }),
  ].filter(Boolean);
  return (
    <Row
      name={team.name}
      summary={team.members.join(", ") || t("project.noTeam")}
      aside={
        <>
          <span className={theme ? "block text-deep" : "block font-normal text-dim"}>
            {theme ?? t("teams.noTheme")}
          </span>
          {before && <span className="block font-normal text-dim">{t("teams.twice")}</span>}
        </>
      }
    >
      <ul className="sheet rows mb-4">
        <li className="px-3 py-2.5 leading-snug">
          <b>{t("team.code")}</b> {team.joinCode}
        </li>
        <li className="px-3 py-2.5 leading-snug">
          <b>{t("teams.project")}</b> {team.project ?? t("teams.noProject")}
        </li>
        {notes.length > 0 && <li className="px-3 py-2.5 leading-snug">{notes.join(" ")}</li>}
      </ul>
      <div className="flex flex-wrap gap-2">
        {theme && (
          <Confirm
            trigger={
              <button type="button" className="btn btn-alt btn-sm">
                {t("teams.clear")}
              </button>
            }
            title={t("teams.clear")}
            action={t("teams.clearSubmit")}
            danger
            onConfirm={() => act({ action: "clearDraw", teamId: team.id }, t("teams.cleared"))}
          >
            <p>{t("teams.clearText", { team: team.name, name: theme })}</p>
          </Confirm>
        )}
        <Confirm
          trigger={
            <button type="button" className="btn btn-alt btn-sm">
              {t("teams.delete")}
            </button>
          }
          title={t("delete.title", { name: team.name })}
          action={t("delete.submit")}
          danger
          onConfirm={() => act({ action: "deleteTeam", teamId: team.id }, t("teams.deleted"))}
        >
          <p>{t(team.project ? "teams.deleteProject" : "teams.deleteText")}</p>
        </Confirm>
      </div>
    </Row>
  );
}
