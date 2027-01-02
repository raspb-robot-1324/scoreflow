import type { Locale } from "./i18n/translate";
import type { EventConfig, TeamDraw, Theme, ThemesStatus } from "./types";

/** With a single theme there is nothing to draw. */
export const MIN_THEMES = 2;
export const MAX_DRAWS = 2;

export function themesStatus(event: Pick<EventConfig, "themes" | "themesReleased">): ThemesStatus {
  if (event.themes.length < MIN_THEMES) return "off";
  return event.themesReleased ? "open" : "soon";
}

/**
 * One of the themes the fewest teams have, at random. The live database does the
 * same in `bhx_draw()`: change both, and the tests compare them.
 */
export function pickTheme(
  themeIds: string[],
  taken: string[],
  not?: string,
  random: () => number = Math.random,
): string | undefined {
  const choices = themeIds.filter((id) => id !== not);
  const teams = (id: string) => taken.filter((other) => other === id).length;
  const fewest = Math.min(...choices.map(teams));
  const pool = choices.filter((id) => teams(id) === fewest);
  return pool[Math.floor(random() * pool.length)];
}

export const themeText = (theme: Theme, locale: Locale) =>
  locale === "fr"
    ? { name: theme.nameFr, text: theme.textFr }
    : { name: theme.nameEn, text: theme.textEn };

/** What a team receives about its own draw. Built only after they've drawn. */
export interface DrawView {
  theme: Theme;
  /** The one they gave up. */
  previous?: Theme;
  /** Out of draws. */
  final: boolean;
  carried: boolean;
  /** Tells one draw from the next. */
  drawnAt: string;
  /** What goes by on the wheel. */
  wheel: Pick<Theme, "nameFr" | "nameEn">[];
}

export function drawView(event: Pick<EventConfig, "themes">, draw: TeamDraw | null): DrawView | null {
  const find = (id?: string) => event.themes.find((theme) => theme.id === id);
  const theme = find(draw?.themeId);
  if (!draw || !theme) return null;
  return {
    theme,
    previous: find(draw.previousId),
    final: draw.draws >= MAX_DRAWS,
    carried: draw.carried,
    drawnAt: draw.drawnAt,
    wheel: event.themes
      .filter(({ id }) => id !== draw.previousId)
      .map(({ nameFr, nameEn }) => ({ nameFr, nameEn })),
  };
}
