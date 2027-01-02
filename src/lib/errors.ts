/**
 * Every failure the UI can explain has a code. The API sends the code, the
 * client looks up `error.<code>` in the visitor's language.
 */
export const ERROR_STATUS = {
  SIGN_IN_REQUIRED: 401,
  BAD_CREDENTIALS: 401,
  FORBIDDEN: 403,
  PREVIEW_READ_ONLY: 403,
  ORGANIZERS_ONLY: 403,
  MAIN_ADMIN_ONLY: 403,
  JUDGES_ONLY: 403,
  VOTERS_ONLY: 403,
  PRESENTERS_ONLY: 403,
  ENTREPRENEURS_ONLY: 403,
  NOT_ASSIGNED: 403,
  JOIN_EVENT_FIRST: 403,
  INVALID_INPUT: 400,
  WEAK_PASSWORD: 400,
  EMAIL_TAKEN: 409,
  CODE_INVALID: 404,
  ALREADY_IN_TRACK: 409,
  ALREADY_ON_TEAM: 409,
  NOT_ON_TEAM: 409,
  TEAM_CHANGED: 409,
  OWNER_ONLY: 403,
  TEAM_FULL: 409,
  TEAM_CODE_INVALID: 404,
  SUBMISSIONS_CLOSED: 409,
  EDIT_CONFLICT: 409,
  VOTING_CLOSED: 409,
  BALLOT_WRONG_COUNT: 400,
  BALLOT_DUPLICATE: 400,
  BALLOT_PROJECT_GONE: 409,
  JUDGING_CLOSED: 409,
  PRIZE_CLOSED: 409,
  TEAMS_CLOSED: 409,
  DRAW_CLOSED: 409,
  DRAW_CLEARED: 409,
  THEMES_TOO_FEW: 409,
  THEME_GONE: 409,
  THEMES_CHANGED: 409,
  DRAW_LOCKED: 409,
  SCORE_INCOMPLETE: 400,
  SCORE_OUT_OF_RANGE: 400,
  PROJECT_DISQUALIFIED: 409,
  PROJECT_NOT_FOUND: 404,
  EVENT_NOT_FOUND: 404,
  USER_NOT_FOUND: 404,
  BOOTH_TAKEN: 409,
  RUBRIC_HAS_SCORES: 409,
  OWN_ROLE: 409,
  OWN_ACCOUNT: 409,
  NO_JUDGES: 409,
  TIMER_NEEDS_MIGRATION: 409,
  TEAMS_NEED_MIGRATION: 409,
  IMAGE_TYPE: 400,
  IMAGE_TOO_LARGE: 413,
  IMAGE_LIMIT: 409,
  TOO_MANY_ATTEMPTS: 429,
  UNAVAILABLE: 503,
  UNEXPECTED: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  /** Extra data for the message or the client (never secrets). */
  readonly details?: Record<string, unknown>;

  constructor(code: ErrorCode, details?: Record<string, unknown>) {
    super(code);
    this.name = "AppError";
    this.code = code;
    this.status = ERROR_STATUS[code];
    this.details = details;
  }
}

/**
 * Use this, never `instanceof`: pages and API routes load separate copies of
 * this file, and the shared store may throw the other copy's AppError.
 */
export function isAppError(error: unknown): error is AppError {
  return (
    error instanceof Error &&
    error.name === "AppError" &&
    "code" in error &&
    String(error.code) in ERROR_STATUS
  );
}
