"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { cx } from "@/lib/cx";
import { useI18n } from "@/lib/i18n/client";
import { useAction } from "@/lib/use-action";
import { Confirm } from "../ui/confirm";
import { PixelIcon } from "../ui/pixel-icon";

type Named = { id: string; name: string };

/** Gives the entrepreneurship prize to this project, after asking. */
export function PrizeButton({
  project,
  current,
  readOnly,
  className,
}: {
  project: Named;
  /** The team's choice so far. */
  current: Named | null;
  readOnly: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [, run] = useAction();

  if (current?.id === project.id) {
    return (
      <p className={cx("btn btn-alt pointer-events-none", className)}>
        <PixelIcon name="check" />
        {t("prize.chosen")}
      </p>
    );
  }
  return (
    <Confirm
      trigger={
        <button
          type="button"
          className={cx("btn", className)}
          disabled={readOnly}
          aria-label={t("prize.chooseName", { name: project.name })}
        >
          {t("prize.choose")}
        </button>
      }
      title={t("prize.name")}
      action={t("prize.choose")}
      onConfirm={() =>
        run(async () => {
          await api("PUT", "/api/prize", { projectId: project.id });
          toast.success(t("prize.saved", { name: project.name }));
          router.refresh();
        })
      }
    >
      <p className="font-semibold">{project.name}</p>
      {current && <p>{t("prize.replaces", { name: current.name })}</p>}
      <p>{t("prize.canChange")}</p>
    </Confirm>
  );
}
