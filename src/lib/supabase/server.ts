import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "./config";

/** Server client with cookie session (for Auth). */
export async function createServerSupabase() {
  const { url, anonKey } = getSupabaseEnv();
  const jar = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return jar.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            jar.set(name, value, options);
          });
        } catch {
          // Called from a Server Component — ignore.
        }
      },
    },
  });
}

/**
 * Data-plane client for API routes.
 * Uses service role when available; otherwise anon (RLS policies allow app writes).
 */
export function createDataSupabase() {
  const { url, anonKey, serviceRoleKey } = getSupabaseEnv();
  return createClient(url, serviceRoleKey || anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
