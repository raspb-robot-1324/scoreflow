"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/client";
import { errorMessage, useAction } from "@/lib/use-action";
import { forgetDraft } from "@/lib/use-autosave";
import { Confirm } from "../ui/confirm";
import { CopyButton } from "../ui/copy-button";
import { TextField } from "../ui/field";
import { Window } from "../ui/window";

const MAX_TEAM_SIZE = 4;

/** First step for a presenter: start the team's project, or join it. */
export function StartWindows() {
  return (
    <div className="grid items-start gap-6 md:grid-cols-2">
      <StartForm action="create" />
      <StartForm action="join" />
    </div>
  );
}

function StartForm({ action }: { action: "create" | "join" }) {
  const { t } = useI18n();
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string>();
  const [pending, run] = useAction();
  const creating = action === "create";
  return (
    <Window title={t(`team.${action}.title`)}>
      <p className="mb-4">{t(`team.${action}.text`)}</p>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!value.trim()) return setError(t(creating ? "editor.nameEmpty" : "code.empty"));
          void run(async () => {
            try {
              await api("POST", "/api/team", creating ? { action, name: value } : { action, code: value });
              router.refresh();
            } catch (failure) {
              setError(errorMessage(t, failure));
            }
          });
        }}
      >
        <TextField
          label={t(creating ? "field.name" : "team.code")}
          hint={creating ? t("team.create.hint") : undefined}
          value={value}
          error={error}
          maxLength={creating ? 80 : 40}
          autoComplete="off"
          autoCapitalize={creating ? "sentences" : "characters"}
          placeholder={creating ? undefined : "TEAM-"}
          onChange={(event) => {
            setValue(event.target.value);
            setError(undefined);
          }}
        />
        <button type="submit" className={creating ? "btn mt-4" : "btn btn-alt mt-4"} disabled={pending}>
          {pending ? t("common.working") : t(`team.${action}.submit`)}
        </button>
      </form>
    </Window>
  );
}

export function TeamWindow({
  project,
  members,
  owner,
  me,
}: {
  project: { id: string; name: string; joinCode: string };
  members: { id: string; name: string }[];
  owner?: string;
  me: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [, run] = useAction();
  const seats = MAX_TEAM_SIZE - members.length;
  const others = members.filter((member) => member.id !== me);

  /** Shows the team as it is now, whether or not this worked. */
  const change = (body: Record<string, unknown>, done?: () => void) =>
    run(async () => {
      try {
        await api("POST", "/api/team", body);
        done?.();
      } finally {
        router.refresh();
      }
    });

  return (
    <Window title={t("field.team")}>
      <ul className="sheet rows">
        {members.map((member) => (
          <li key={member.id} className="px-3 py-2 font-semibold leading-snug">
            {member.name}
            <span className="font-normal text-dim">
              {member.id === me && ` ${t("team.you")}`}
              {member.id === owner && others.length > 0 && ` · ${t("team.owner")}`}
            </span>
          </li>
        ))}
      </ul>
      {seats > 0 && (
        <>
          <p className="mb-2 mt-4 leading-snug">{t.count("team.invite", seats)}</p>
          <div className="flex items-center justify-between gap-3">
            <code className="font-px text-[31px] leading-none">{project.joinCode}</code>
            <CopyButton text={project.joinCode} label={t("team.copyCode")} />
          </div>
        </>
      )}
      <div className="mt-5 grid gap-2.5">
        {others.length > 0 && (
          <Confirm
            trigger={
              <button type="button" className="btn btn-alt btn-sm">
                {t("team.leave.open")}
              </button>
            }
            title={t("team.leave.title")}
            action={t("team.leave.submit")}
            danger
            onConfirm={() => change({ action: "leave" })}
          >
            <p>{t("team.leave.text")}</p>
            {owner === me && <p>{t("team.leave.owner", { name: others[0].name })}</p>}
          </Confirm>
        )}
        {owner === me && (
          <Confirm
            trigger={
              <button type="button" className="btn btn-alt btn-sm text-stop">
                {t("team.delete.open")}
              </button>
            }
            title={t("delete.title", { name: project.name })}
            action={t("delete.submit")}
            danger
            onConfirm={() =>
              change({ action: "delete", projectId: project.id, teamSize: members.length }, () => {
                forgetDraft(project.id);
                toast.success(t("delete.done"));
              })
            }
          >
            <p>{t.count("team.delete.text", members.length)}</p>
          </Confirm>
        )}
      </div>
    </Window>
  );
}
