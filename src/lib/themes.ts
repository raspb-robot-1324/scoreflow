import type { Locale } from "./i18n/translate";
import type { EventConfig, TeamDraw, Theme, ThemesStatus } from "./types";

/** With a single constraint there is nothing to draw. */
export const MIN_CONSTRAINTS = 2;
export const MAX_DRAWS = 2;

type Themes = Pick<EventConfig, "themes">;
const ofKind = (themes: Theme[], kind: Theme["kind"]) => themes.filter((theme) => theme.kind === kind);
export const themesOf = ({ themes }: Themes) => ofKind(themes, "theme");
export const constraintsOf = ({ themes }: Themes) => ofKind(themes, "constraint");

/** Whether teams would have anything to choose from. */
export const hasPaths = (event: Themes) =>
  themesOf(event).length > 0 || constraintsOf(event).length >= MIN_CONSTRAINTS;

export function themesStatus(event: Pick<EventConfig, "themes" | "themesReleased">): ThemesStatus {
  if (!hasPaths(event)) return "off";
  return event.themesReleased ? "open" : "soon";
}

/**
 * One of the constraints the fewest teams have, at random. The live database does
 * the same in `bhx_draw()`: change both, and the tests compare them.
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

/** What a team receives about what it chose or drew. */
export interface DrawView {
  theme: Theme;
  /** A constraint from the draw, not a theme they chose. */
  drawn: boolean;
  /** The one they gave up. */
  previous?: Theme;
  /** Out of draws. */
  final: boolean;
  /** They may draw again, and there is something else to draw. */
  redraw: boolean;
  carried: boolean;
  /** When they last drew: tells one draw from the next. */
  drawnAt: string;
  /** What goes by on the wheel. */
  wheel: Pick<Theme, "nameFr" | "nameEn">[];
}

/** What the team's project has to follow right now. */
export const pathId = (draw: TeamDraw | null | undefined) => draw?.choiceId || draw?.themeId || undefined;

export function drawView(event: Themes, draw: TeamDraw | null): DrawView | null {
  const find = (id?: string) => event.themes.find((theme) => theme.id === id);
  const theme = find(pathId(draw));
  if (!draw || !theme) return null;
  const drawn = !draw.choiceId;
  const wheel = constraintsOf(event).filter(({ id }) => id !== draw.previousId);
  return {
    theme,
    drawn,
    previous: drawn ? find(draw.previousId) : undefined,
    final: drawn && draw.draws >= MAX_DRAWS,
    redraw: drawn && draw.draws < MAX_DRAWS && constraintsOf(event).some(({ id }) => id !== theme.id),
    carried: drawn && draw.carried,
    drawnAt: draw.drawnAt,
    wheel: drawn ? wheel.map(({ nameFr, nameEn }) => ({ nameFr, nameEn })) : [],
  };
}

/** Everything a team's page needs. */
export interface TeamPath {
  draw: DrawView | null;
  /** What they can choose, once released. Never the constraints themselves. */
  options: { themes: Theme[]; mystery: boolean } | null;
  /** The constraint they drew, while they're on a theme. It waits for them. */
  kept: Theme | null;
  /** Organizers removed what they had. */
  removed: boolean;
}

export const NO_PATH: TeamPath = { draw: null, options: null, kept: null, removed: false };

export function teamPath(event: EventConfig, draw: TeamDraw | null): TeamPath {
  const view = drawView(event, draw);
  return {
    draw: view,
    options:
      themesStatus(event) === "open"
        ? { themes: themesOf(event), mystery: constraintsOf(event).length >= MIN_CONSTRAINTS }
        : null,
    kept: (!view?.drawn && event.themes.find(({ id }) => id === draw?.themeId)) || null,
    removed: draw !== null && view === null,
  };
}
