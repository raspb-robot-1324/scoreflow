"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cx } from "@/lib/cx";
import { useI18n } from "@/lib/i18n/client";
import { readScoreDraft } from "@/lib/use-score-draft";
import { PixelIcon } from "../ui/pixel-icon";

export type RouteStop = {
  id: string;
  name: string;
  tagline: string;
  booth?: string;
  score: number | null;
  vetoed: boolean;
};

/** Everything a judge has to visit, in walking order. */
export function RouteList({ judgeId, stops, open }: { judgeId: string; stops: RouteStop[]; open: boolean }) {
  const { t, locale } = useI18n();
  const [drafts, setDrafts] = useState<Set<string>>(new Set());
  useEffect(() => {
    setDrafts(new Set(stops.filter((s) => readScoreDraft(judgeId, s.id)).map((s) => s.id)));
  }, [judgeId, stops]);

  return (
    <ul className="sheet rows">
      {stops.map((stop) => {
        const state = stop.vetoed
          ? t("mark.disqualified")
          : drafts.has(stop.id)
            ? t("judge.unsaved")
            : stop.score === null
              ? t("mark.toScore")
              : null;
        return (
          <li key={stop.id}>
            <Link
              href={open && !stop.vetoed ? `/judge/${stop.id}` : `/projects/${stop.id}`}
              className={cx(
                "flex min-h-[72px] items-center gap-3 px-3.5 sm:gap-4 py-2.5 no-underline hover:bg-ice sm:px-4",
                stop.vetoed && "text-dim",
              )}
            >
              <span className="w-[38px] flex-none font-px sm:w-[52px] text-[43px] leading-none text-deep">
                {stop.booth ?? "?"}
              </span>
              <span className="flex-1 leading-snug">
                <b className="block">{stop.name}</b>
                {stop.tagline && <span className="block text-[16px] text-dim">{stop.tagline}</span>}
              </span>
              {state ? (
                <span
                  className={cx(
                    "flex-none text-right text-[16px] font-semibold",
                    // On a phone, no score already says it: names need the room.
                    state === t("mark.toScore") && "max-sm:sr-only",
                  )}
                >
                  {state}
                </span>
              ) : (
                <span className="flex flex-none items-center gap-2 font-px text-[31px] leading-none">
                  <PixelIcon name="check" className="text-go" />
                  {new Intl.NumberFormat(`${locale}-CA`).format(stop.score!)}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
