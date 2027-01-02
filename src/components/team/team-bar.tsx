"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n/client";
import { canFormTeams } from "@/lib/phase-access";
import { useLiveEvent } from "../shell/live-event";

/** Follows presenters without a team around until they have one. */
export function TeamBar() {
  const { t } = useI18n();
  const event = useLiveEvent();
  if (usePathname() === "/submit" || !canFormTeams(event?.phase)) return null;
  return (
    <div className="no-print flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-b-3 border-ink bg-deep px-gutter py-2 text-center text-white">
      <p className="leading-snug">{t("team.bar")}</p>
      <Link href="/submit" className="btn btn-alt btn-sm">
        {t("team.barLink")}
      </Link>
    </div>
  );
}
