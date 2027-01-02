import { AppError } from "../errors";
import { canFormTeams } from "../phase-access";
import { getStore } from "../store";
import { drawView, NO_PATH, teamPath, themesOf, themesStatus, type DrawView, type TeamPath } from "../themes";
import type { EventConfig, User } from "../types";

async function requireOpen(user: User): Promise<{ event: EventConfig; teamId: string }> {
  if (user.role !== "participant") throw new AppError("PRESENTERS_ONLY");
  if (!user.eventId) throw new AppError("JOIN_EVENT_FIRST");
  if (!user.projectId) throw new AppError("NOT_ON_TEAM");
  const event = await (await getStore()).getEvent(user.eventId);
  if (!event) throw new AppError("EVENT_NOT_FOUND");
  if (themesStatus(event) !== "open" || !canFormTeams(event.phase)) {
    throw new AppError("DRAW_CLOSED");
  }
  return { event, teamId: user.projectId };
}

/**
 * Takes one of the themes. A team can change its mind until it draws a
 * constraint. If a teammate just drew one, the answer is that constraint.
 */
export async function chooseTheme(user: User, themeId: string): Promise<TeamPath> {
  const { event, teamId } = await requireOpen(user);
  if (!themesOf(event).some((theme) => theme.id === themeId)) throw new AppError("THEME_GONE");
  const store = await getStore();
  const current = await store.getDraw(teamId);
  if (!current?.draws) await store.chooseTheme(event.id, teamId, user.id, themeId);
  return teamPath(event, await store.getDraw(teamId));
}

/**
 * Draws the team's constraint, or draws it again. Any member can press the button
 * and the store makes sure it counts once: whoever presses late gets the result.
 */
export async function drawTheme(user: User, again: boolean): Promise<TeamPath> {
  const { event, teamId } = await requireOpen(user);
  const store = await getStore();
  if (again) await store.redrawTheme(teamId, user.id);
  else await store.drawTheme(event.id, teamId, user.id);

  const path = teamPath(event, await store.getDraw(teamId));
  // An organizer changed something while their page showed the old draw.
  if (!path.draw?.drawn) throw new AppError("DRAW_CLEARED");
  return path;
}

/** What the team has so far, for the jury. */
export async function loadDraw(event: EventConfig, teamId: string): Promise<DrawView | null> {
  if (themesStatus(event) === "off") return null;
  return drawView(event, await (await getStore()).getDraw(teamId));
}

/** The same, with what they can choose, for the team itself. */
export async function loadPath(event: EventConfig, teamId: string): Promise<TeamPath> {
  if (themesStatus(event) === "off") return NO_PATH;
  return teamPath(event, await (await getStore()).getDraw(teamId));
}
