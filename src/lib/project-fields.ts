import type { EditableFields } from "./services/projects";
import { normalizeUrl } from "./url";
import type { EditorProject } from "./views";

export type { EditableFields };
export type FieldName = keyof EditableFields;

const LINKS = ["githubUrl", "websiteUrl", "videoUrl"] as const;
const LINES = ["name", "tagline"] as const;
const PROSE = [
  "description",
  "inspiration",
  "howWeBuilt",
  "challenges",
  "accomplishments",
  "whatsNext",
] as const;
const LISTS = ["tags", "builtWith", "memberNames"] as const;
export const FIELD_NAMES: readonly FieldName[] = [...LINES, ...PROSE, ...LINKS, ...LISTS];

const isIn = (list: readonly string[], field: string) => list.includes(field);
export const isLink = (field: FieldName) => isIn(LINKS, field);

export function pickFields(project: EditorProject): EditableFields {
  return Object.fromEntries(
    FIELD_NAMES.map((field) => [field, project[field]]),
  ) as unknown as EditableFields;
}

/** The form the server stores, so a trailing space doesn't count as a change. */
export function canonical(field: FieldName, value: EditableFields[FieldName]): string {
  if (Array.isArray(value)) return JSON.stringify(value);
  if (isLink(field)) return normalizeUrl(value) ?? value;
  if (isIn(LINES, field)) return value.replace(/\s+/g, " ").trim();
  return value.trim();
}

export const sameField = (
  field: FieldName,
  a: EditableFields[FieldName],
  b: EditableFields[FieldName],
) => canonical(field, a) === canonical(field, b);

/** Problems that keep one field from being saved. The others still save. */
export function fieldProblem(
  field: FieldName,
  value: EditableFields[FieldName],
): "nameEmpty" | "badLink" | null {
  if (field === "name" && !String(value).trim()) return "nameEmpty";
  if (isLink(field) && normalizeUrl(String(value)) === null) return "badLink";
  return null;
}
