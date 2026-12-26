"use client";

import { EDITION } from "@/lib/edition";
import { useI18n } from "@/lib/i18n/client";
import { useNow } from "@/lib/use-now";

/** Montréal time, wherever the laptop thinks it is. */
export function Clock() {
  const { locale } = useI18n();
  const now = useNow();
  const text = now
    ? new Intl.DateTimeFormat(`${locale}-CA`, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: EDITION.timeZone,
      }).format(now)
    : "";
  return (
    <time className="sunken grid min-h-[39px] min-w-[92px] place-items-center px-3 font-px text-[27px] leading-none">
      {text}
    </time>
  );
}
