import { createHmac, timingSafeEqual } from "crypto";

/** Long enough to cover the whole weekend plus setup, on every device. */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14;

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function createSessionToken(
  userId: string,
  key: string,
  now = Date.now(),
): string {
  const payload = `${Buffer.from(userId).toString("base64url")}.${Math.floor(now / 1000)}`;
  return `${payload}.${sign(payload, key)}`;
}

/** Returns the user id, or null if the token is forged, malformed or expired. */
export function readSessionToken(
  token: string | undefined,
  key: string,
  now = Date.now(),
): string | null {
  const parts = token?.split(".");
  if (parts?.length !== 3) return null;
  const [id, issued, signature] = parts;

  const expected = Buffer.from(sign(`${id}.${issued}`, key));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }

  const age = Math.floor(now / 1000) - Number(issued);
  if (!Number.isFinite(age) || age > SESSION_MAX_AGE_SECONDS) return null;
  return Buffer.from(id, "base64url").toString("utf8");
}
