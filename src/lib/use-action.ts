"use client";

import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "./api";
import { useI18n } from "./i18n/client";
import type { MessageKey, Translator, Vars } from "./i18n/translate";

export function errorMessage(t: Translator, error: unknown): string {
  const known = error instanceof ApiError ? error : new ApiError("UNEXPECTED");
  return t(`error.${known.code}` as MessageKey, known.details as Vars);
}

/** Loads another page, and keeps the button busy until it is there. */
export function leaveFor(path: string): Promise<never> {
  window.location.assign(path);
  return new Promise(() => undefined);
}

/**
 * Runs one thing at a time: a second tap while the first is in flight is ignored.
 * Failures show as a message. Resolves to whether it worked.
 */
export function useAction() {
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const running = useRef(false);

  const run = useCallback(
    async (work: () => Promise<unknown>): Promise<boolean> => {
      if (running.current) return false;
      running.current = true;
      setPending(true);
      try {
        await work();
        return true;
      } catch (error) {
        if (!(error instanceof ApiError)) console.error(error);
        toast.error(errorMessage(t, error));
        return false;
      } finally {
        running.current = false;
        setPending(false);
      }
    },
    [t],
  );
  return [pending, run] as const;
}
