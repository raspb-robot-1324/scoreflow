import type { Project } from "./types";

export const REQUIRED_ITEMS = [
  "name",
  "tagline",
  "description",
  "inspiration",
  "howWeBuilt",
  "tags",
  "builtWith",
  "githubUrl",
] as const;

export const SUGGESTED_ITEMS = ["imageUrls", "videoUrl"] as const;

export type CompletenessItem =
  | (typeof REQUIRED_ITEMS)[number]
  | (typeof SUGGESTED_ITEMS)[number];

type Fields = Pick<Project, CompletenessItem>;

const MIN_DESCRIPTION = 40;

export function isFilled(project: Fields, item: CompletenessItem): boolean {
  const value = project[item];
  if (Array.isArray(value)) return value.length > 0;
  if (item === "description") return value.trim().length >= MIN_DESCRIPTION;
  return value.trim().length > 0;
}

/** Required items still missing. Empty means the project is ready to be judged. */
export function missingItems(project: Fields): CompletenessItem[] {
  return REQUIRED_ITEMS.filter((item) => !isFilled(project, item));
}
