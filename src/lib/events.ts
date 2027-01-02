import { themesStatus } from "./themes";
import type { EventConfig, PublicEvent } from "./types";

const LIVE = new Set(["teams", "submission", "voting", "judging"]);

/**
 * The event the public site is about: the newest one that is live, else the
 * newest being prepared, else the last one to close. Drafting next year's event
 * never hides the one that is running, and closing a practice run never tells
 * people that the real event is over.
 */
export function primaryEvent(events: EventConfig[]): EventConfig | null {
  const latest = (list: EventConfig[], date: "createdAt" | "updatedAt") =>
    [...list].sort((a, b) => b[date].localeCompare(a[date]))[0];
  return (
    latest(events.filter((e) => LIVE.has(e.phase)), "createdAt") ??
    latest(events.filter((e) => e.phase === "draft"), "createdAt") ??
    latest(events, "updatedAt") ??
    null
  );
}

export function publicEvent(event: EventConfig): PublicEvent {
  return {
    id: event.id,
    name: event.name,
    phase: event.phase,
    phaseEndsAt: event.phaseEndsAt || undefined,
    themes: themesStatus(event),
    updatedAt: event.updatedAt,
  };
}
