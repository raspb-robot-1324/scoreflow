import { createHmac } from "crypto";

export type SupabaseEnv = { url: string; serviceRoleKey: string };

/** `BHX_STORE=local` forces the JSON file store, whatever else is configured. */
export function forcesLocalStore(): boolean {
  return process.env.BHX_STORE === "local";
}

/**
 * Supabase settings, or null when the app should run on the local JSON store.
 *
 * A half-configured deployment must fail loudly: quietly falling back to a file
 * on a serverless host would accept votes and lose them.
 */
export function getSupabaseEnv(): SupabaseEnv | null {
  if (forcesLocalStore()) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceRoleKey) return { url, serviceRoleKey };
  if (url || process.env.NODE_ENV === "production") {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are both required. " +
        "For a throwaway local store, set BHX_STORE=local.",
    );
  }
  return null;
}

/**
 * Key that signs session cookies. Derived from the service role key so there is
 * no extra variable to forget; SESSION_SECRET overrides it if you want one.
 */
export function getSessionKey(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const supabase = getSupabaseEnv();
  if (supabase) {
    return createHmac("sha256", supabase.serviceRoleKey)
      .update("bhx-session-v1")
      .digest("hex");
  }
  return "local-development-only";
}

/** Persona switcher. Only ever available on the local store. */
export function isDemoEnabled(): boolean {
  return (
    process.env.NEXT_PUBLIC_ENABLE_DEMO === "true" && getSupabaseEnv() === null
  );
}

/** The main admin's email: an organizer as soon as it signs up, and the only one
 *  who manages the other organizers. */
export function getMainAdminEmail(): string | null {
  return process.env.ORGANIZER_EMAIL?.trim().toLowerCase() || null;
}
