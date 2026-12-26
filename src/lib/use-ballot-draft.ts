"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const CHANGED = "bhx-ballot-changed";
const keyFor = (eventId: string, userId: string) => `bhx-ballot:${eventId}:${userId}`;

function subscribe(listener: () => void) {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}

const memory = new Map<string, string>();

function read(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

function parse(raw: string | null): string[] | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : null;
  } catch {
    return null;
  }
}

function write(key: string, picks: string[] | null) {
  // Private browsing can refuse storage: picks then last until a reload.
  memory.delete(key);
  try {
    if (picks) localStorage.setItem(key, JSON.stringify(picks));
    else localStorage.removeItem(key);
  } catch {
    if (picks) memory.set(key, JSON.stringify(picks));
  }
  window.dispatchEvent(new Event(CHANGED));
}

/**
 * Picks that aren't cast yet, favourite first. Kept on the device, so voters can walk around,
 * open projects from their page and come back without losing them.
 */
export function useBallotDraft(ids: { eventId: string; userId: string }, saved: string[]) {
  const key = keyFor(ids.eventId, ids.userId);
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const picks = useMemo(() => parse(raw) ?? saved, [raw, saved]);

  /** Starts from what's stored, not what's drawn: quick taps all count. */
  const toggle = useCallback(
    (id: string) => {
      const now = parse(read(key)) ?? saved;
      write(key, now.includes(id) ? now.filter((pick) => pick !== id) : [...now, id]);
    },
    [key, saved],
  );
  /** Trades places with the pick above it, among the ones on screen. */
  const raise = useCallback(
    (id: string, shown: string[]) => {
      const now = (parse(read(key)) ?? saved).filter((pick) => shown.includes(pick));
      const place = now.indexOf(id);
      if (place < 1) return;
      [now[place - 1], now[place]] = [now[place], now[place - 1]];
      write(key, now);
    },
    [key, saved],
  );
  const clearDraft = useCallback(() => write(key, null), [key]);
  return { picks, toggle, raise, clearDraft };
}
