"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";

export function BoothBanner({
  boothNumber,
  projectId,
  projectName,
}: {
  boothNumber: string;
  projectId: string;
  projectName?: string;
}) {
  const { t } = useI18n();

  return (
    <div className="border-b border-sky-200 bg-sky-100 text-black">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-black/60">
            {t("booth.label")}
          </p>
          <p className="mt-0.5 font-display text-xl font-bold tracking-tight text-black sm:text-2xl">
            {t("booth.banner", { booth: boothNumber })}
          </p>
          {projectName ? (
            <p className="mt-0.5 truncate text-sm text-black/70">
              {projectName}
            </p>
          ) : null}
        </div>
        <Link
          href={`/projects/${projectId}`}
          className="shrink-0 rounded-lg bg-sky-800 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-sky-900"
        >
          {t("booth.viewProject")}
        </Link>
      </div>
    </div>
  );
}
