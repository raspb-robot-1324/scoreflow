"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useState } from "react";
import { cx } from "@/lib/cx";
import { useI18n } from "@/lib/i18n/client";

/**
 * A window that asks before something that matters. `onConfirm` may be async:
 * the window stays open while it runs, and if it reports failure.
 */
export function Confirm({
  trigger,
  title,
  children,
  action,
  danger,
  onConfirm,
  onOpen,
}: {
  trigger: React.ReactElement<Record<string, unknown>>;
  title: string;
  children?: React.ReactNode;
  action: string;
  danger?: boolean;
  onConfirm: () => Promise<boolean | void> | boolean | void;
  onOpen?: () => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      if ((await onConfirm()) !== false) setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        if (next) onOpen?.();
        setOpen(next);
      }}
    >
      <AlertDialog.Trigger render={trigger} />
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="backdrop" />
        <AlertDialog.Popup className="dialog win">
          <div className="win-bar">
            <AlertDialog.Title className="win-title">{title}</AlertDialog.Title>
          </div>
          <div className="win-body">
            {children && (
              <AlertDialog.Description render={<div />} className="space-y-3">
                {children}
              </AlertDialog.Description>
            )}
            <div className="mt-5 flex flex-wrap justify-end gap-2.5">
              <AlertDialog.Close className="btn btn-alt" disabled={busy}>
                {t("common.cancel")}
              </AlertDialog.Close>
              <button
                type="button"
                className={cx("btn", danger && "btn-stop")}
                disabled={busy}
                onClick={confirm}
              >
                {busy ? t("common.working") : action}
              </button>
            </div>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
