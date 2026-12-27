import { randomInt } from "crypto";
import type { EventConfig, Role } from "./types";

/** No 0/O, 1/I/L: these get read aloud and typed on phones. */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

function randomCode(length: number): string {
  return Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

/** Six characters is about 900 million combinations. */
export const makeTrackCode = (prefix: string) => `${prefix}-${randomCode(6)}`;
/** Organizer codes hand over the whole event, so they are longer. */
export const makeOrganizerCode = () => `ORG-${randomCode(10)}`;
export const makeTeamCode = () => `TEAM-${randomCode(5)}`;
/** Read out loud at the help desk, then changed or thrown away. */
export const makeTemporaryPassword = () =>
  `${randomCode(4)}-${randomCode(4)}`.toLowerCase();

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

export type JoinableRole = Exclude<Role, "unassigned">;

export function resolveJoinCode(
  events: EventConfig[],
  rawCode: string,
): { event: EventConfig; role: JoinableRole } | null {
  const code = normalizeCode(rawCode);
  if (!code) return null;
  for (const event of events) {
    const tracks: [string, JoinableRole][] = [
      [event.participantJoinCode, "participant"],
      [event.voterJoinCode, "voter"],
      [event.judgeInviteCode, "judge"],
      [event.entrepreneurJoinCode, "entrepreneur"],
      [event.organizerJoinCode, "admin"],
    ];
    // An unset code must never match, whatever was typed.
    const match = tracks.find(([own]) => own && normalizeCode(own) === code);
    if (match) return { event, role: match[1] };
  }
  return null;
}

export function slugify(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "event"
  );
}
