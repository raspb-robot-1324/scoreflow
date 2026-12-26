"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import type { PublicEvent } from "@/lib/types";
import { Confirm } from "../ui/confirm";
import { TextField } from "../ui/field";
import { Window } from "../ui/window";
import { useAdmin } from "./use-admin";

export function EventPanel({
  event,
  peerVoteLimit,
  events,
}: {
  event: { id: string; name: string } | null;
  peerVoteLimit: number;
  events: PublicEvent[];
}) {
  const { t } = useI18n();
  const { act, pending } = useAdmin();
  const [name, setName] = useState(event?.name ?? "");
  const [limit, setLimit] = useState(String(peerVoteLimit));
  const [newName, setNewName] = useState("");
  const votes = Number(limit);
  const valid = name.trim() && Number.isInteger(votes) && votes >= 1 && votes <= 20;
  const others = events.filter((e) => e.id !== event?.id);

  return (
    <div className="grid items-start gap-6 md:grid-cols-2">
      {event && (
        <Window title={t("event.settings")}>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (valid) void act({ action: "updateEvent", name, peerVoteLimit: votes }, t("event.saved"));
            }}
          >
            <TextField label={t("event.name")} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
            <TextField
              label={t("event.votes")}
              hint={t("event.votesHint")}
              type="number"
              min={1}
              max={20}
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
            />
            <button type="submit" className="btn justify-self-start" disabled={!valid || pending}>
              {t("common.save")}
            </button>
          </form>
        </Window>
      )}
      <Window title={t("event.others")}>
        {others.length > 0 && (
          <ul className="sheet rows mb-5">
            {others.map((other) => (
              <li key={other.id} className="flex items-center gap-3 py-2 pl-3.5 pr-2">
                <span className="flex-1 leading-snug">
                  <b className="block">{other.name}</b>
                  <span className="text-[15px] text-dim">{t(`phase.${other.phase}.name`)}</span>
                </span>
                <button
                  type="button"
                  className="btn btn-alt btn-sm"
                  disabled={pending}
                  onClick={() => act({ action: "switchEvent", eventId: other.id })}
                >
                  {t("event.switch")}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="leading-snug">{t("event.newText")}</p>
        <Confirm
          trigger={
            <button type="button" className={event ? "btn btn-alt mt-4" : "btn mt-4"}>
              {t("event.new")}
            </button>
          }
          title={t("event.new")}
          action={t("event.newSubmit")}
          onOpen={() => setNewName("")}
          onConfirm={() => (newName.trim() ? act({ action: "createEvent", name: newName }) : false)}
        >
          <TextField label={t("event.name")} value={newName} maxLength={80} onChange={(e) => setNewName(e.target.value)} />
        </Confirm>
      </Window>
    </div>
  );
}
