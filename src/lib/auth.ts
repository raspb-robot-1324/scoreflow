import { cookies } from "next/headers";
import { cache } from "react";
import { getSessionKey } from "./env";
import { AppError } from "./errors";
import {
  createSessionToken,
  readSessionToken,
  SESSION_MAX_AGE_SECONDS,
} from "./session-token";
import { getStore } from "./store";
import type { Role, SessionUser } from "./types";

const SESSION_COOKIE = "bhx_session";
const VIEW_AS_COOKIE = "bhx_view_as";

export const VIEW_AS_ROLES = ["participant", "voter", "judge", "entrepreneur"] as const;

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

/** The signed-in person, read fresh from the store once per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const userId = readSessionToken(token, getSessionKey());
  if (!userId) return null;

  const user = await (await getStore()).getUser(userId);
  if (!user) return null;

  const requested = jar.get(VIEW_AS_COOKIE)?.value as Role | undefined;
  const viewAs =
    user.role === "admin"
      ? VIEW_AS_ROLES.find((role) => role === requested)
      : undefined;

  return { ...user, role: viewAs ?? user.role, trueRole: user.role, viewAs };
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AppError("SIGN_IN_REQUIRED");
  return user;
}

/** For anything that writes: organizer previews may look but not touch. */
export async function requireWriter(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.viewAs) throw new AppError("PREVIEW_READ_ONLY");
  return user;
}

export async function requireOrganizer(): Promise<SessionUser> {
  const user = await requireWriter();
  if (user.role !== "admin") throw new AppError("ORGANIZERS_ONLY");
  return user;
}

export async function startSession(userId: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, createSessionToken(userId, getSessionKey()), {
    ...cookieOptions(),
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  jar.delete(VIEW_AS_COOKIE);
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(VIEW_AS_COOKIE);
}

export async function setViewAs(role: Role | null) {
  const jar = await cookies();
  if (role) jar.set(VIEW_AS_COOKIE, role, cookieOptions());
  else jar.delete(VIEW_AS_COOKIE);
}
