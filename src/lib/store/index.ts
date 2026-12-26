import { getSupabaseEnv } from "../env";
import type { Store } from "./types";

export type { Store } from "./types";

/** On globalThis because pages and API routes can load separate module copies. */
const shared = globalThis as typeof globalThis & {
  __bhxStore?: Promise<Store> | null;
};

export function getStore(): Promise<Store> {
  shared.__bhxStore ??= createStore().catch((error) => {
    shared.__bhxStore = null;
    throw error;
  });
  return shared.__bhxStore;
}

async function createStore(): Promise<Store> {
  const env = getSupabaseEnv();
  if (env) {
    const { createSupabaseStore } = await import("./supabase");
    return createSupabaseStore(env);
  }
  const { createLocalStore } = await import("./local");
  return createLocalStore();
}

/** Tests swap in their own store. */
export function setStoreForTests(next: Store | null) {
  shared.__bhxStore = next ? Promise.resolve(next) : null;
}
