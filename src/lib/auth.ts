import { cookies } from "next/headers";
import { getUser, readDb } from "./db";
import type { Role, SessionUser } from "./types";

export const SESSION_COOKIE = "bhx_session";
export const VIEW_AS_COOKIE = "bhx_view_as";

const VIEW_AS_ROLES: Role[] = ["participant", "voter", "judge"];

export function isTrueAdmin(user: SessionUser | null | undefined): boolean {
  if (!user) return false;
  return user.trueRole === "admin" || (!user.viewAs && user.role === "admin");
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const userId = jar.get(SESSION_COOKIE)?.value;
  if (!userId) return null;
  const db = await readDb();
  const user = getUser(db, userId);
  if (!user) return null;

  const trueRole = user.role;
  const rawViewAs = jar.get(VIEW_AS_COOKIE)?.value as Role | undefined;
  const viewAs =
    trueRole === "admin" &&
    rawViewAs &&
    VIEW_AS_ROLES.includes(rawViewAs)
      ? rawViewAs
      : undefined;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: viewAs ?? trueRole,
    trueRole,
    viewAs,
    eventId: user.eventId,
    projectId: user.projectId,
  };
}

export async function requireSession(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}

export async function requireRole(
  roles: SessionUser["role"][],
): Promise<SessionUser> {
  const user = await requireSession();
  if (!roles.includes(user.role)) throw new Error("FORBIDDEN");
  return user;
}

/** Admin actions must use the real account, not a view-as preview. */
export async function requireTrueAdmin(): Promise<SessionUser> {
  const user = await requireSession();
  if (!isTrueAdmin(user)) throw new Error("FORBIDDEN");
  return user;
}

export async function setSessionCookie(userId: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, userId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(VIEW_AS_COOKIE);
}

export async function setViewAsCookie(role: Role | null) {
  const jar = await cookies();
  if (!role) {
    jar.delete(VIEW_AS_COOKIE);
    return;
  }
  if (!VIEW_AS_ROLES.includes(role)) {
    throw new Error("Invalid view-as role");
  }
  jar.set(VIEW_AS_COOKIE, role, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
}
