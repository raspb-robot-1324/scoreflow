import { cache } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "./auth";
import { primaryEvent } from "./events";
import { getStore } from "./store";
import type { EventConfig, Role, SessionUser } from "./types";

/**
 * Who is looking, and at which event: their own, or the current one for
 * visitors. Loaded once per request, shared by the layout and the page.
 * The event includes access codes, so never hand it whole to a client component.
 */
export const getViewer = cache(
  async (): Promise<{ user: SessionUser | null; event: EventConfig | null }> => {
    const user = await getSessionUser();
    const store = await getStore();
    const own = user?.eventId ? await store.getEvent(user.eventId) : null;
    return { user, event: own ?? primaryEvent(await store.listEvents()) };
  },
);

/** Where each kind of account does its work. */
export const HOME: Record<Role, string> = {
  unassigned: "/join",
  participant: "/submit",
  voter: "/vote",
  judge: "/judge",
  admin: "/admin",
};

/** For pages that belong to certain roles: sends everyone else where they belong. */
export async function requireViewer(roles: Role[], path: string) {
  const { user, event } = await getViewer();
  if (!user) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (!roles.includes(user.role)) redirect(HOME[user.role]);
  return { user, event };
}
