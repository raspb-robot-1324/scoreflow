import { cookies } from "next/headers";
import { getUser, readDb } from "./db";
import type { SessionUser } from "./types";

export const SESSION_COOKIE = "bhx_session";

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const userId = jar.get(SESSION_COOKIE)?.value;
  if (!userId) return null;
  const db = await readDb();
  const user = getUser(db, userId);
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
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
