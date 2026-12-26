import { getSupabaseEnv } from "../env";
import type { LocalMemory } from "./local";
import type { Store } from "./types";

export type { Store } from "./types";

/** On globalThis because pages and API routes can load separate module copies. */
const shared = globalThis as typeof globalThis & {
  __bhxStore?: Promise<Store> | null;
  __bhxMemory?: LocalMemory;
};

/**
 * In development only the data is shared. A shared store would go on running the
 * code it was made with after an edit, next to pages that expect the new code.
 */
const holder: Pick<typeof shared, "__bhxStore"> =
  process.env.NODE_ENV === "development" ? {} : shared;

export function getStore(): Promise<Store> {
  holder.__bhxStore ??= createStore().catch((error) => {
    holder.__bhxStore = null;
    throw error;
  });
  return holder.__bhxStore;
}

async function createStore(): Promise<Store> {
  const env = getSupabaseEnv();
  if (env) {
    const { createSupabaseStore } = await import("./supabase");
    return createSupabaseStore(env);
  }
  const { createLocalStore, newMemory } = await import("./local");
  shared.__bhxMemory ??= newMemory();
  return createLocalStore({ memory: shared.__bhxMemory });
}

/** Tests swap in their own store. */
export function setStoreForTests(next: Store | null) {
  holder.__bhxStore = next ? Promise.resolve(next) : null;
}
