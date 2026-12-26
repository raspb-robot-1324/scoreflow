"use client";

import { EDITION } from "@/lib/edition";
import { useI18n } from "@/lib/i18n/client";
import { useLiveEvent, useSecondsUntil } from "../shell/live-event";
import { LedNumber } from "../ui/led";
import { DeskWindow } from "./desk-window";

export function CountdownWindow({ className }: { className?: string }) {
  const { t } = useI18n();
  const event = useLiveEvent();
  const phase = event?.phase ?? "draft";
  const target = event?.phaseEndsAt ?? (phase === "draft" ? EDITION.kickoff : undefined);
  const seconds = useSecondsUntil(target);
  if (!target || phase === "closed" || seconds === 0) return null;

  const part = (size: number, wrap: number) =>
    seconds === null ? null : Math.floor(seconds / size) % wrap;
  const cells = [
    { label: t("time.d"), value: part(86400, 1000) },
    { label: t("time.h"), value: part(3600, 24) },
    { label: t("time.m"), value: part(60, 60) },
    { label: t("time.s"), value: part(1, 60) },
  ].slice(seconds !== null && seconds < 86400 ? 1 : 0);

  return (
    <DeskWindow title={t(`phase.${phase}.until`)} className={className}>
      <div role="timer" className="flex gap-1.5 text-center text-[16px] leading-tight sm:gap-2.5">
        {cells.map(({ label, value }) => (
          <div key={label} className="flex-1 sm:flex-none">
            <div className="mx-auto mb-[7px] h-16 w-full max-w-[78px] bg-black px-2 py-[7px] shadow-[inset_2px_2px_var(--lo),inset_-2px_-2px_#fff] sm:w-[78px]">
              <LedNumber value={value} />
            </div>
            <span className="sr-only">{value ?? ""} </span>
            {label}
          </div>
        ))}
      </div>
    </DeskWindow>
  );
}
