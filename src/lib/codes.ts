import { randomBytes } from "crypto";
import type { AppDatabase, EventConfig, Role } from "./types";

export function makeCode(prefix: string): string {
  return `${prefix}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

export type CodeKind = "participant" | "voter" | "judge" | "organizer";

export function resolveJoinCode(
  db: AppDatabase,
  rawCode: string,
): { event: EventConfig; kind: CodeKind } | null {
  const code = normalizeCode(rawCode);
  for (const event of db.events) {
    if (normalizeCode(event.participantJoinCode) === code) {
      return { event, kind: "participant" };
    }
    if (normalizeCode(event.voterJoinCode) === code) {
      return { event, kind: "voter" };
    }
    if (normalizeCode(event.judgeInviteCode) === code) {
      return { event, kind: "judge" };
    }
    if (normalizeCode(event.organizerJoinCode) === code) {
      return { event, kind: "organizer" };
    }
  }
  return null;
}

export function roleForCodeKind(kind: CodeKind): Role {
  if (kind === "participant") return "participant";
  if (kind === "voter") return "voter";
  if (kind === "organizer") return "admin";
  return "judge";
}

export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "event"
  );
}
