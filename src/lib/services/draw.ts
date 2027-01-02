import { AppError } from "../errors";
import { canFormTeams } from "../phase-access";
import { getStore } from "../store";
import { drawView, themesStatus, type DrawView } from "../themes";
import type { EventConfig, User } from "../types";

/**
 * Draws the team's theme, or draws it again. Any member can press the button and
 * the store makes sure it counts once: whoever presses late gets the result.
 */
export async function drawTheme(user: User, again: boolean): Promise<DrawView> {
  if (user.role !== "participant") throw new AppError("PRESENTERS_ONLY");
  if (!user.eventId) throw new AppError("JOIN_EVENT_FIRST");
  if (!user.projectId) throw new AppError("NOT_ON_TEAM");
  const store = await getStore();
  const event = await store.getEvent(user.eventId);
  if (!event) throw new AppError("EVENT_NOT_FOUND");
  if (themesStatus(event) !== "open" || !canFormTeams(event.phase)) {
    throw new AppError("DRAW_CLOSED");
  }

  if (again) await store.redrawTheme(user.projectId, user.id);
  else await store.drawTheme(event.id, user.projectId, user.id);

  const view = drawView(event, await store.getDraw(user.projectId));
  // An organizer gave them a fresh start while their page showed the old draw.
  if (!view) throw new AppError("DRAW_CLEARED");
  return view;
}

/** What the team has drawn so far, for its own pages and the jury's. */
export async function loadDraw(event: EventConfig, teamId: string): Promise<DrawView | null> {
  if (themesStatus(event) === "off") return null;
  return drawView(event, await (await getStore()).getDraw(teamId));
}
