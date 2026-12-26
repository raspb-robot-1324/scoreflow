"use client";

import { useI18n } from "@/lib/i18n/client";
import { useLiveEvent, useSecondsUntil } from "./live-event";

const two = (n: number) => String(n).padStart(2, "0");

/** "1:04:09", "04:09", or "2 d 4 h" when it's far away. */
function useRemaining(target: string | undefined): string | null {
  const { t } = useI18n();
  const seconds = useSecondsUntil(target);
  if (seconds === null) return null;
  if (seconds === 0) return t("time.up");
  const hours = Math.floor(seconds / 3600);
  if (hours >= 24) {
    return t("time.days", { d: Math.floor(hours / 24), h: hours % 24 });
  }
  const rest = `${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}

/** What's happening right now, and for how much longer. */
export function PhaseStatus({ className = "text-[25px]" }: { className?: string }) {
  const { t } = useI18n();
  const event = useLiveEvent();
  const remaining = useRemaining(event?.phaseEndsAt);
  if (!event) return null;
  return (
    <p
      className={`flex min-w-0 items-baseline gap-2 whitespace-nowrap font-px leading-none ${className}`}
    >
      <span className="truncate">{t(`phase.${event.phase}.status`)}</span>
      {remaining && <span className="tabular-nums text-deep">{remaining}</span>}
    </p>
  );
}
