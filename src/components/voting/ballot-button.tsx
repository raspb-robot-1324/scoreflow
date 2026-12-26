"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/client";
import { useBallotDraft } from "@/lib/use-ballot-draft";
import { PixelIcon } from "../ui/pixel-icon";

/** Picks this project from its own page, then points back to the ballot. */
export function BallotButton({
  projectId,
  ids,
  saved,
  votable,
  needed,
}: {
  projectId: string;
  ids: { eventId: string; userId: string };
  saved: string[];
  /** Projects still in the running. */
  votable: string[];
  needed: number;
}) {
  const { t } = useI18n();
  const { picks: stored, toggle } = useBallotDraft(ids, saved);
  const picks = stored.filter((id) => votable.includes(id));
  const place = picks.indexOf(projectId) + 1;
  const picked = place > 0;
  const full = !picked && picks.length >= needed;
  return (
    <div className="grid gap-2.5">
      <button
        type="button"
        className={picked ? "btn btn-alt" : "btn"}
        aria-pressed={picked}
        disabled={full}
        onClick={() => toggle(projectId)}
      >
        {picked && <PixelIcon name="check" />}
        {picked ? t.nth("vote.place", place) : t("vote.pick")}
      </button>
      {full && <p className="text-[16px] leading-snug">{t("vote.fullHere")}</p>}
      <Link href="/vote" className="btn btn-alt btn-sm">
        {t("vote.goToBallot", { n: picks.length, needed })}
      </Link>
    </div>
  );
}
