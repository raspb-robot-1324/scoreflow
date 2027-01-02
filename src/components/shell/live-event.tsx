"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/client";
import type { PublicEvent } from "@/lib/types";
import { useNow } from "@/lib/use-now";

const POLL_MS = 15_000;
/** People watch the clock when time runs out, so look more often then. */
const DEADLINE_POLL_MS = 5_000;
/** Everyone is looking at a locked button, waiting for the themes. */
const WAITING_POLL_MS = 4_000;
const STALE_AFTER_MS = 60_000;

const Context = createContext<{ event: PublicEvent | null; clockOffset: number }>({
  event: null,
  clockOffset: 0,
});

const newer = (a: PublicEvent, b: PublicEvent) =>
  Date.parse(a.updatedAt) > Date.parse(b.updatedAt);

/**
 * Keeps every open page in step with the organizers: when they change the
 * phase, pages update by themselves. Nobody has to be told to reload.
 */
export function LiveEvent({
  initial,
  serverNow,
  children,
}: {
  initial: PublicEvent | null;
  serverNow: number;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const [polled, setPolled] = useState<PublicEvent | null>(null);
  const [clockOffset, setClockOffset] = useState(0);

  const event =
    polled && initial && polled.id === initial.id && newer(polled, initial)
      ? polled
      : initial;

  // Some phones have the wrong time; the countdown shouldn't.
  useEffect(() => {
    const offset = serverNow - Date.now();
    setClockOffset(Math.abs(offset) > 5000 ? offset : 0);
  }, [serverNow]);

  const latest = useRef(event);
  useEffect(() => {
    latest.current = event;
  }, [event]);

  const eventId = initial?.id;
  useEffect(() => {
    if (!eventId) return;
    let timer: ReturnType<typeof setTimeout>;
    let refreshedAt = Date.now();
    let stopped = false;

    async function poll() {
      clearTimeout(timer);
      if (document.hidden || stopped) return;
      try {
        const response = await fetch("/api/pulse", { signal: AbortSignal.timeout(8000) });
        const { events } = (await response.json()) as { events: PublicEvent[] };
        const next = events.find((e) => e.id === eventId);
        const known = latest.current;
        if (!stopped && next && known && newer(next, known)) {
          setPolled(next);
          if (next.themes !== known.themes && next.phase === known.phase) {
            setTimeout(() => router.refresh(), Math.random() * 2500);
          }
          if (next.phase !== known.phase) {
            toast.info(t(`phase.${next.phase}.now`));
            refreshedAt = Date.now();
            // Spread out, so a full room doesn't reload in the same second.
            setTimeout(() => router.refresh(), Math.random() * 2500);
          }
        }
      } catch {
        // Offline for a moment. The next round will tell.
      }
      const endsAt = latest.current?.phaseEndsAt;
      const left = endsAt ? Date.parse(endsAt) - Date.now() : Infinity;
      const near = left < 30_000 && left > -10 * 60_000;
      const waiting = latest.current?.phase === "teams" && latest.current.themes === "soon";
      timer = setTimeout(poll, waiting ? WAITING_POLL_MS : near ? DEADLINE_POLL_MS : POLL_MS);
    }

    function onVisible() {
      if (document.hidden) return;
      void poll();
      if (Date.now() - refreshedAt > STALE_AFTER_MS) {
        refreshedAt = Date.now();
        router.refresh();
      }
    }

    void poll();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [eventId, router, t]);

  return <Context.Provider value={{ event, clockOffset }}>{children}</Context.Provider>;
}

export const useLiveEvent = () => useContext(Context).event;

/** Seconds until `target`, corrected for this device's clock. Null on the server. */
export function useSecondsUntil(target: string | undefined): number | null {
  const now = useNow();
  const { clockOffset } = useContext(Context);
  if (!target || now === null) return null;
  return Math.max(0, Math.floor((Date.parse(target) - now - clockOffset) / 1000));
}
