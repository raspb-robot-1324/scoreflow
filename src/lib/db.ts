import { promises as fs } from "fs";
import path from "path";
import { createSeedDatabase } from "./seed";
import { isSupabaseConfigured } from "./supabase/config";
import { readSupabaseDb, writeSupabaseDb } from "./db-supabase";
import type { AppDatabase, EventConfig, User } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "store.json");

let writeQueue: Promise<unknown> = Promise.resolve();

function normalizeDb(db: AppDatabase): AppDatabase {
  return {
    ...db,
    projects: db.projects.map((p) => ({
      ...p,
      imageUrls: p.imageUrls ?? [],
    })),
  };
}

async function ensureLocalDb(): Promise<AppDatabase> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as AppDatabase;
    if (!parsed.events && (parsed as unknown as { event?: EventConfig }).event) {
      const legacy = parsed as unknown as {
        event: EventConfig;
        users: User[];
        projects: AppDatabase["projects"];
        peerBallots: AppDatabase["peerBallots"];
        assignments: AppDatabase["assignments"];
        judgeScores: AppDatabase["judgeScores"];
      };
      return normalizeDb({
        events: [legacy.event],
        users: legacy.users,
        projects: legacy.projects,
        peerBallots: legacy.peerBallots,
        assignments: legacy.assignments,
        judgeScores: legacy.judgeScores,
      });
    }
    return normalizeDb(parsed);
  } catch {
    const seed = createSeedDatabase();
    await fs.writeFile(DB_PATH, JSON.stringify(seed, null, 2), "utf8");
    return seed;
  }
}

async function persistLocal(db: AppDatabase): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, DB_PATH);
}

export async function readDb(): Promise<AppDatabase> {
  if (isSupabaseConfigured()) {
    try {
      return normalizeDb(await readSupabaseDb());
    } catch (err) {
      console.error("Supabase read failed, falling back to local store:", err);
      return ensureLocalDb();
    }
  }
  return ensureLocalDb();
}

export async function writeDb(db: AppDatabase): Promise<void> {
  const normalized = normalizeDb(db);
  const run = writeQueue.then(async () => {
    if (isSupabaseConfigured()) {
      try {
        await writeSupabaseDb(normalized);
        return;
      } catch (err) {
        console.error("Supabase write failed, persisting locally:", err);
      }
    }
    await persistLocal(normalized);
  });
  writeQueue = run.catch(() => undefined);
  await run;
}

export async function updateDb(
  mutator: (db: AppDatabase) => void | Promise<void>,
): Promise<AppDatabase> {
  const run = writeQueue.then(async () => {
    const db = await readDb();
    await mutator(db);
    const normalized = normalizeDb(db);
    if (isSupabaseConfigured()) {
      try {
        await writeSupabaseDb(normalized);
        return normalized;
      } catch (err) {
        console.error("Supabase write failed, persisting locally:", err);
      }
    }
    await persistLocal(normalized);
    return normalized;
  });
  writeQueue = run.catch(() => undefined);
  return run;
}

export async function resetDb(): Promise<AppDatabase> {
  if (isSupabaseConfigured()) {
    // Re-read live Supabase seed; do not wipe remote demo data from the UI.
    return normalizeDb(await readSupabaseDb());
  }
  const seed = createSeedDatabase();
  await writeDb(seed);
  return seed;
}

export function getUser(db: AppDatabase, userId: string) {
  return db.users.find((u) => u.id === userId);
}

export function getProject(db: AppDatabase, projectId: string) {
  return db.projects.find((p) => p.id === projectId);
}

export function getEvent(db: AppDatabase, eventId: string) {
  return db.events.find((e) => e.id === eventId);
}

export function getUserEvent(db: AppDatabase, user: User | { eventId?: string }) {
  if (!user.eventId) return db.events[0];
  return getEvent(db, user.eventId) ?? db.events[0];
}

export function usingSupabase(): boolean {
  return isSupabaseConfigured();
}
