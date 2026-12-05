import { promises as fs } from "fs";
import path from "path";
import { createSeedDatabase } from "./seed";
import type { AppDatabase } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "store.json");

let writeQueue: Promise<unknown> = Promise.resolve();

async function ensureDb(): Promise<AppDatabase> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_PATH, "utf8");
    return JSON.parse(raw) as AppDatabase;
  } catch {
    const seed = createSeedDatabase();
    await fs.writeFile(DB_PATH, JSON.stringify(seed, null, 2), "utf8");
    return seed;
  }
}

export async function readDb(): Promise<AppDatabase> {
  return ensureDb();
}

async function persist(db: AppDatabase): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, DB_PATH);
}

export async function writeDb(db: AppDatabase): Promise<void> {
  const run = writeQueue.then(() => persist(db));
  writeQueue = run.catch(() => undefined);
  await run;
}

export async function updateDb(
  mutator: (db: AppDatabase) => void | Promise<void>,
): Promise<AppDatabase> {
  const run = writeQueue.then(async () => {
    const db = await ensureDb();
    await mutator(db);
    await persist(db);
    return db;
  });
  writeQueue = run.catch(() => undefined);
  return run;
}

export async function resetDb(): Promise<AppDatabase> {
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
