"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { Confirm } from "../ui/confirm";
import { CopyButton } from "../ui/copy-button";
import { Window } from "../ui/window";
import { useAdmin } from "./use-admin";

export type CodeCard = {
  role: "participant" | "voter" | "judge" | "entrepreneur" | "admin";
  code: string;
  link: string;
  /** Drawn on the server. */
  qr: React.ReactNode;
};

export function CodesPanel({ codes }: { codes: CodeCard[] }) {
  const { t } = useI18n();
  const { act } = useAdmin();
  return (
    <>
      <div className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
        {codes.map((card) => (
          <CodeWindow key={card.role} card={card} />
        ))}
      </div>
      <Window title={t("codes.new")} className="max-w-[620px]">
        <p className="leading-snug">{t("codes.newText")}</p>
        <Confirm
          trigger={
            <button type="button" className="btn btn-alt mt-4">
              {t("codes.newSubmit")}
            </button>
          }
          title={t("codes.new")}
          action={t("codes.newSubmit")}
          danger
          onConfirm={() => act({ action: "regenerateCodes" }, t("codes.newDone"))}
        >
          <p>{t("codes.newConfirm")}</p>
        </Confirm>
      </Window>
    </>
  );
}

function CodeWindow({ card }: { card: CodeCard }) {
  const { t } = useI18n();
  // The organizer code hands over the whole event: keep it off shared screens.
  const secret = card.role === "admin";
  const [shown, setShown] = useState(!secret);
  return (
    <Window title={t(`role.${card.role}.many`)}>
      <p className="xl:min-h-[4.2em] leading-snug">{t(`codes.${card.role}`)}</p>
      {shown ? (
        <>
          <div className="sheet my-4">{card.qr}</div>
          <p className="break-all font-px text-[34px] leading-[0.9]">{card.code}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton text={card.code} label={t("codes.copy")} />
            <CopyLink link={card.link} />
          </div>
        </>
      ) : (
        <button type="button" className="btn btn-alt mt-4" onClick={() => setShown(true)}>
          {t("codes.show")}
        </button>
      )}
    </Window>
  );
}

function CopyLink({ link }: { link: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-alt btn-sm"
      onClick={() =>
        navigator.clipboard.writeText(link).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        })
      }
    >
      {copied ? t("common.copied") : t("codes.link")}
    </button>
  );
}
