"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/client";
import { fold } from "@/lib/text";
import type { Role } from "@/lib/types";
import { Confirm } from "../ui/confirm";
import { CopyButton } from "../ui/copy-button";
import { Window } from "../ui/window";
import { AddOrganizer } from "./add-organizer";
import { Row } from "./row";
import { useAdmin } from "./use-admin";

export type AdminPerson = {
  id: string;
  name: string;
  email: string;
  role: Role;
  project?: string;
  teammates: number;
  /** What disappears with the account. */
  scored: number;
  assigned: number;
  voted: boolean;
  pickedPrize: boolean;
};

const ROLES = ["participant", "voter", "judge", "entrepreneur", "admin"] as const;
const FILTERS = ["all", ...ROLES, "teamless"] as const;
type Filter = (typeof FILTERS)[number];
/** Enough to browse; past this, searching is quicker. */
const SHOWN = 60;

export function PeoplePanel({
  people,
  me,
  mainAdmin,
}: {
  people: AdminPerson[];
  me: string;
  /** Manages the other organizers. The server checks it too. */
  mainAdmin: boolean;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<Filter>("all");
  const words = fold(query).split(/\s+/).filter(Boolean);
  const matches = (person: AdminPerson, filter: Filter) =>
    filter === "all" ||
    (filter === "teamless" ? person.role === "participant" && !person.project : person.role === filter);
  const found = people.filter((person) => {
    const text = fold(`${person.name} ${person.email} ${person.project ?? ""}`);
    return matches(person, role) && words.every((word) => text.includes(word));
  });

  return (
    <Window title={t("admin.people")}>
      {mainAdmin && <AddOrganizer />}
      <input
        type="search"
        className="field"
        placeholder={t("people.search")}
        aria-label={t("people.search")}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="my-3 flex flex-wrap gap-2">
        {FILTERS.map((filter) => {
          const count = people.filter((person) => matches(person, filter)).length;
          if (count === 0 && filter !== "all") return null;
          return (
            <button
              key={filter}
              type="button"
              className="btn btn-alt btn-sm"
              aria-pressed={role === filter}
              onClick={() => setRole(filter)}
            >
              {filter === "all" ? t("people.all") : filter === "teamless" ? t("people.teamless") : t(`role.${filter}.many`)}{" "}
              {count}
            </button>
          );
        })}
      </div>
      {found.length === 0 ? (
        <p>{people.length <= 1 ? t("people.empty") : t("people.none")}</p>
      ) : (
        <ul className="sheet rows">
          {found.slice(0, SHOWN).map((person) => (
            <PersonRow key={person.id} person={person} isMe={person.id === me} mainAdmin={mainAdmin} />
          ))}
        </ul>
      )}
      {found.length > SHOWN && (
        <p className="mt-3">{t("people.more", { shown: SHOWN, total: found.length })}</p>
      )}
    </Window>
  );
}

function PersonRow({
  person,
  isMe,
  mainAdmin,
}: {
  person: AdminPerson;
  isMe: boolean;
  mainAdmin: boolean;
}) {
  const { t } = useI18n();
  const { act, run, pending } = useAdmin();
  const [next, setNext] = useState<Role>("unassigned");
  const [password, setPassword] = useState<string>();
  const options: Role[] = (["unassigned", ...ROLES] satisfies Role[]).filter(
    (r) => r !== person.role && (r !== "admin" || mainAdmin),
  );
  const locked = person.role === "admin" && !isMe && !mainAdmin;

  return (
    <Row
      name={person.name}
      summary={person.email}
      aside={
        <>
          {t(`role.${person.role}`)}
          {person.role === "participant" && (
            <span className="block max-w-[34vw] truncate font-normal text-dim sm:max-w-[260px]">
              {person.project ?? t("project.noTeam")}
            </span>
          )}
        </>
      }
    >
      {password && (
        <div className="sheet mb-4 flex flex-wrap items-center gap-3 p-3">
          <p className="flex-1 basis-[200px] leading-snug">
            {t("people.newPassword")} <b className="mt-1 block font-px text-[34px] font-normal leading-none">{password}</b>
          </p>
          <CopyButton text={password} label={t("people.copyPassword")} />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {!isMe && !locked && (
          <Confirm
            trigger={
              <button type="button" className="btn btn-alt btn-sm">
                {t("people.changeRole")}
              </button>
            }
            title={t("people.changeRole")}
            action={t("common.save")}
            onOpen={() => setNext(options[0])}
            onConfirm={() => act({ action: "setRole", userId: person.id, role: next }, t("people.roleChanged"))}
          >
            <label className="block">
              <span className="mb-1.5 block font-semibold">{person.name}</span>
              <select className="field" value={next} onChange={(event) => setNext(event.target.value as Role)}>
                {options.map((option) => (
                  <option key={option} value={option}>
                    {option === "unassigned" ? t("people.release") : t(`role.${option}`)}
                  </option>
                ))}
              </select>
            </label>
            <p className="leading-snug">{t(next === "unassigned" ? "people.releaseText" : "people.roleText")}</p>
          </Confirm>
        )}
        {locked ? (
          <p className="leading-snug">{t("organizer.locked")}</p>
        ) : (
          <Confirm
            trigger={
              <button type="button" className="btn btn-alt btn-sm">
                {t("people.reset")}
              </button>
            }
            title={t("people.reset")}
            action={t("people.resetSubmit")}
            onConfirm={() =>
              run(async () => {
                const result = await api<{ password: string }>("POST", "/api/admin", {
                  action: "resetPassword",
                  userId: person.id,
                });
                setPassword(result.password);
              })
            }
          >
            <p>{t("people.resetText", { name: person.name })}</p>
          </Confirm>
        )}
        {person.project && (
          <Confirm
            trigger={
              <button type="button" className="btn btn-alt btn-sm">
                {t("people.leaveTeam")}
              </button>
            }
            title={t("people.leaveTeam")}
            action={t("people.leaveSubmit")}
            onConfirm={() => act({ action: "removeFromTeam", userId: person.id })}
          >
            <p>{t("people.leaveText", { name: person.name, project: person.project })}</p>
          </Confirm>
        )}
        {!isMe && !locked && (
          <Confirm
            trigger={
              <button type="button" className="btn btn-alt btn-sm text-stop">
                {t("people.remove")}
              </button>
            }
            title={t("people.removeTitle", { name: person.name })}
            action={t("people.removeSubmit")}
            danger
            onConfirm={() =>
              act({ action: "removePerson", userId: person.id }, t("people.removed", { name: person.name }))
            }
          >
            <p>{t("people.removeText")}</p>
            {person.project && (
              <p>
                {t(person.teammates > 0 ? "people.removeTeam" : "people.removeAlone", { project: person.project })}
              </p>
            )}
            {person.voted && <p>{t("people.removeVote")}</p>}
            {person.pickedPrize && <p>{t("people.removePrize")}</p>}
            {person.scored > 0 && <p>{t.count("people.removeScores", person.scored)}</p>}
            {person.assigned > 0 && <p>{t("people.removeJudge")}</p>}
            <p>{t("people.removeBack")}</p>
          </Confirm>
        )}
        {pending && <span className="self-center">{t("common.working")}</span>}
      </div>
    </Row>
  );
}
