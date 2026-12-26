"use client";

import { useEffect } from "react";
import { Desktop } from "@/components/shell/page";
import { Window } from "@/components/ui/window";
import { useI18n } from "@/lib/i18n/client";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useI18n();
  useEffect(() => console.error(error), [error]);
  return (
    <Desktop>
      <Window as="h1" title={t("crash.title")}>
        <p>{t("crash.text")}</p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button type="button" className="btn" onClick={() => retry()}>
            {t("crash.retry")}
          </button>
          <button type="button" className="btn btn-alt" onClick={() => window.location.reload()}>
            {t("crash.reload")}
          </button>
        </div>
      </Window>
    </Desktop>
  );
}
