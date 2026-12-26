"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { AdminAction } from "@/lib/schemas";
import { useAction } from "@/lib/use-action";

/** Runs an organizer action, then shows the page with its effect. */
export function useAdmin() {
  const router = useRouter();
  const [pending, run] = useAction();
  const act = useCallback(
    (action: AdminAction, done?: string) =>
      run(async () => {
        await api("POST", "/api/admin", action);
        if (done) toast.success(done);
        router.refresh();
      }),
    [router, run],
  );
  return { pending, act, run, refresh: router.refresh };
}
