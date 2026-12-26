import { AppError } from "./errors";

/**
 * Slows down guessing. Counts live in this server instance only, so treat it as
 * friction on top of long random codes and Supabase's own sign-in limits.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function limitAttempts(
  key: string,
  max: number,
  windowMs: number,
  now = Date.now(),
): void {
  if (buckets.size > 5000) {
    for (const [id, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(id);
    }
  }
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  bucket.count += 1;
  if (bucket.count > max) throw new AppError("TOO_MANY_ATTEMPTS");
}
