"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import type { CheckResult } from "@/lib/types";
import { useAction } from "@/lib/use-action";
import type { Moderation } from "@/lib/views";
import { PixelIcon, type IconName } from "../ui/pixel-icon";

const LOOK: Record<CheckResult["status"], { icon: IconName; color: string }> = {
  pass: { icon: "check", color: "text-go" },
  warn: { icon: "warn", color: "text-blue" },
  fail: { icon: "cross", color: "text-stop" },
  pending: { icon: "dot", color: "text-lo" },
  skipped: { icon: "dot", color: "text-lo" },
};

export function CheckLine({ label, check }: { label: string; check: CheckResult }) {
  const { t } = useI18n();
  const { icon, color } = LOOK[check.status];
  return (
    <li className="flex gap-3 px-3 py-2.5 leading-snug">
      <span className="grid h-6 w-5 flex-none place-items-center">
        <PixelIcon name={icon} className={color} />
      </span>
      <span>
        <b>{label}</b>{" "}
        {/* Checks stored before codes existed only have an English message. */}
        {check.code ? t(`check.${check.code}` as MessageKey) : check.message}
      </span>
    </li>
  );
}

/** What judges and organizers see on a project, and nobody else. */
export function StaffPanel({
  projectId,
  info,
  readOnly,
}: {
  projectId: string;
  info: Moderation;
  readOnly: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, run] = useAction();
  return (
    <div className="grid gap-3.5">
      {info.vetoed && (
        <p className="border-3 border-ink bg-stop px-3 py-2.5 leading-snug text-white">
          <b>{t("mark.disqualified")}.</b> {info.vetoReason}
        </p>
      )}
      {info.aiFlagged && (
        <p className="sheet px-3 py-2.5 leading-snug">
          <b>{t("staff.aiFlag")}</b> {info.aiFlagNote}
        </p>
      )}
      <ul className="sheet rows">
        <CheckLine label={t("check.github")} check={info.checks.github} />
        <CheckLine label={t("check.website")} check={info.checks.website} />
        <CheckLine label={t("check.ci")} check={info.checks.ci} />
      </ul>
      {info.missing.length > 0 && (
        <p className="leading-snug">
          <b>{t("staff.missing")}</b>{" "}
          {info.missing.map((item) => t(`field.${item}`).toLowerCase()).join(", ")}
        </p>
      )}
      <button
        type="button"
        className="btn btn-alt btn-sm justify-self-start"
        disabled={pending || readOnly}
        onClick={() =>
          run(async () => {
            await api("POST", `/api/projects/${projectId}/checks`);
            router.refresh();
          })
        }
      >
        {pending ? t("staff.checking") : t("staff.recheck")}
      </button>
    </div>
  );
}
