import { randomUUID, scryptSync, timingSafeEqual } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { AppError } from "../errors";
import { createSeedData, type LocalData, TEST_LOGINS } from "../seed";
import type { EventConfig, Project, User } from "../types";
import type { Store } from "./types";

const DEFAULT_FILE =
  process.env.BHX_STORE_FILE ?? path.join(process.cwd(), "data", "store.json");

function hash(password: string, salt: string = randomUUID()): string {
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}

function matches(password: string, stored: string): boolean {
  const [salt] = stored.split(":");
  const a = Buffer.from(stored);
  const b = Buffer.from(hash(password, salt));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** What a local store holds between calls. */
export interface LocalMemory {
  data: LocalData | null;
  queue: Promise<unknown>;
  lastTime: number;
}
export const newMemory = (): LocalMemory => ({
  data: null,
  queue: Promise.resolve(),
  lastTime: 0,
});

/**
 * Development store: one JSON file, one queue. It enforces the same rules as the
 * database (unique booths, one team per person, last-write checks) so behaviour
 * seen locally is behaviour you get live. Pass `file: null` to stay in memory.
 */
export function createLocalStore(
  options: { file?: string | null; seed?: () => LocalData; memory?: LocalMemory } = {},
): Store & { reset(): Promise<void> } {
  const file = options.file === undefined ? DEFAULT_FILE : options.file;
  const seed = () => {
    const fresh = (options.seed ?? createSeedData)();
    for (const { userId, password } of TEST_LOGINS) {
      if (fresh.users.some((u) => u.id === userId)) fresh.passwords[userId] = hash(password);
    }
    return fresh;
  };

  const memory = options.memory ?? newMemory();

  /** Always later than anything before it, so a changed row never looks unchanged. */
  const now = (previous?: string) => {
    memory.lastTime = Math.max(
      Date.now(),
      memory.lastTime + 1,
      previous ? Date.parse(previous) + 1 : 0,
    );
    return new Date(memory.lastTime).toISOString();
  };

  async function load(): Promise<LocalData> {
    if (memory.data) return memory.data;
    if (file) {
      try {
        const parsed = JSON.parse(await fs.readFile(file, "utf8")) as LocalData;
        if (parsed.version === 3) return (memory.data = parsed);
      } catch {
        // First run, or a file from an older version: start from the seed.
      }
    }
    memory.data = seed();
    await persist(memory.data);
    return memory.data;
  }

  async function persist(next: LocalData) {
    if (!file) return;
    await fs.mkdir(path.dirname(file), { recursive: true });
    const temporary = `${file}.${process.pid}.tmp`;
    await fs.writeFile(temporary, JSON.stringify(next, null, 2), "utf8");
    await fs.rename(temporary, file);
  }

  function enqueue<T>(work: () => Promise<T>): Promise<T> {
    const result = memory.queue.then(work);
    memory.queue = result.catch(() => undefined);
    return result;
  }

  const read = <T>(pick: (db: LocalData) => T): Promise<T> =>
    enqueue(async () => structuredClone(pick(await load())));

  const write = <T>(change: (db: LocalData) => T): Promise<T> =>
    enqueue(async () => {
      const draft = structuredClone(await load());
      const result = change(draft);
      await persist(draft);
      memory.data = draft;
      return structuredClone(result);
    });

  const boothKey = (booth?: string) => booth?.trim().toLowerCase();

  function assertBoothFree(db: LocalData, project: Project) {
    const key = boothKey(project.boothNumber);
    if (!key) return;
    const clash = db.projects.some(
      (other) =>
        other.id !== project.id &&
        other.eventId === project.eventId &&
        boothKey(other.boothNumber) === key,
    );
    if (clash) throw new AppError("BOOTH_TAKEN");
  }

  return {
    kind: "local",

    reset: () =>
      enqueue(async () => {
        memory.data = seed();
        await persist(memory.data);
      }),

    listEvents: () => read((db) => db.events),
    getEvent: (id) => read((db) => db.events.find((e) => e.id === id) ?? null),
    insertEvent: (event) => write((db) => void db.events.push(event)),
    updateEvent: (id, patch) =>
      write((db) => {
        const event = db.events.find((e) => e.id === id);
        if (!event) return null;
        return Object.assign<EventConfig, Partial<EventConfig>>(event, {
          ...patch,
          updatedAt: now(),
        });
      }),

    getUser: (id) => read((db) => db.users.find((u) => u.id === id) ?? null),
    listMembers: (projectIds) =>
      read((db) =>
        db.users.filter((u) => u.projectId && projectIds.includes(u.projectId)),
      ),
    updateUser: (id, patch) =>
      write((db) => {
        const user = db.users.find((u) => u.id === id);
        if (!user) return null;
        if (patch.name !== undefined) user.name = patch.name;
        if (patch.role !== undefined) user.role = patch.role;
        if (patch.eventId !== undefined) user.eventId = patch.eventId ?? undefined;
        if (patch.projectId !== undefined) {
          user.projectId = patch.projectId ?? undefined;
        }
        return user;
      }),
    claimTeam: (userId, projectId) =>
      write((db) => {
        const user = db.users.find((u) => u.id === userId);
        if (!user || user.projectId) return false;
        user.projectId = projectId;
        return true;
      }),
    releaseTeam: (userId, projectId) =>
      write((db) => {
        const user = db.users.find((u) => u.id === userId);
        if (user?.projectId === projectId) user.projectId = undefined;
      }),

    createAccount: ({ password, ...account }) =>
      write((db) => {
        if (db.users.some((u) => u.email === account.email)) {
          throw new AppError("EMAIL_TAKEN");
        }
        const user: User = { id: `user-${randomUUID()}`, ...account };
        db.users.push(user);
        db.passwords[user.id] = hash(password);
        return user;
      }),
    async verifyPassword(email, password) {
      const found = await read((db) => {
        const user = db.users.find((u) => u.email === email);
        return user ? { id: user.id, stored: db.passwords[user.id] } : null;
      });
      if (!found?.stored || !matches(password, found.stored)) {
        throw new AppError("BAD_CREDENTIALS");
      }
      return found.id;
    },
    setPassword: (userId, password) =>
      write((db) => void (db.passwords[userId] = hash(password))),
    deleteAccount: (userId) =>
      write((db) => {
        db.users = db.users.filter((u) => u.id !== userId);
        delete db.passwords[userId];
        db.peerBallots = db.peerBallots.filter((b) => b.voterId !== userId);
        db.assignments = db.assignments.filter((a) => a.judgeId !== userId);
        db.judgeScores = db.judgeScores.filter((s) => s.judgeId !== userId);
        db.prizePicks = db.prizePicks.filter((p) => p.pickedBy !== userId);
      }),

    listProjects: (eventId) =>
      read((db) => db.projects.filter((p) => p.eventId === eventId)),
    getProject: (id) =>
      read((db) => db.projects.find((p) => p.id === id) ?? null),
    findProjectByJoinCode: (eventId, code) =>
      read(
        (db) =>
          db.projects.find((p) => p.eventId === eventId && p.joinCode === code) ??
          null,
      ),
    insertProject: (project) =>
      write((db) => {
        assertBoothFree(db, project);
        db.projects.push(project);
      }),
    updateProject: (id, patch, updateOptions) =>
      write((db) => {
        const project = db.projects.find((p) => p.id === id);
        if (!project) return null;
        const expected = updateOptions?.ifUpdatedAt;
        if (expected && project.updatedAt !== expected) return null;
        assertBoothFree(db, { ...project, ...patch });
        return Object.assign<Project, Partial<Project>>(project, {
          ...patch,
          updatedAt: now(project.updatedAt),
        });
      }),
    setChecks: (projectId, checks) =>
      write((db) => {
        const project = db.projects.find((p) => p.id === projectId);
        if (project) project.checks = checks;
      }),
    deleteProject: (id) =>
      write((db) => {
        db.projects = db.projects.filter((p) => p.id !== id);
        db.assignments = db.assignments.filter((a) => a.projectId !== id);
        db.judgeScores = db.judgeScores.filter((s) => s.projectId !== id);
        db.prizePicks = db.prizePicks.filter((p) => p.projectId !== id);
        for (const user of db.users) {
          if (user.projectId === id) user.projectId = undefined;
        }
      }),

    getBallot: (voterId, eventId) =>
      read(
        (db) =>
          db.peerBallots.find(
            (b) => b.voterId === voterId && b.eventId === eventId,
          ) ?? null,
      ),
    saveBallot: (ballot) =>
      write((db) => {
        db.peerBallots = db.peerBallots.filter(
          (b) => b.voterId !== ballot.voterId || b.eventId !== ballot.eventId,
        );
        db.peerBallots.push(ballot);
      }),

    listAssignmentsForJudge: (judgeId) =>
      read((db) => db.assignments.filter((a) => a.judgeId === judgeId)),
    addAssignments: (assignments) =>
      write((db) => {
        for (const next of assignments) {
          const exists = db.assignments.some(
            (a) => a.judgeId === next.judgeId && a.projectId === next.projectId,
          );
          if (!exists) db.assignments.push(next);
        }
      }),
    removeAssignments: (assignments) =>
      write((db) => {
        db.assignments = db.assignments.filter(
          (a) =>
            !assignments.some((b) => a.judgeId === b.judgeId && a.projectId === b.projectId),
        );
      }),
    listScoresByJudge: (judgeId) =>
      read((db) => db.judgeScores.filter((s) => s.judgeId === judgeId)),
    listScoresForProject: (projectId) =>
      read((db) => db.judgeScores.filter((s) => s.projectId === projectId)),
    saveScore: (score) =>
      write((db) => {
        db.judgeScores = db.judgeScores.filter(
          (s) => s.judgeId !== score.judgeId || s.projectId !== score.projectId,
        );
        db.judgeScores.push(score);
      }),

    getPrizePick: (eventId) =>
      read((db) => db.prizePicks.find((p) => p.eventId === eventId) ?? null),
    savePrizePick: (pick) =>
      write((db) => {
        db.prizePicks = db.prizePicks.filter((p) => p.eventId !== pick.eventId);
        db.prizePicks.push(pick);
      }),

    getSnapshot: (eventId) =>
      read((db) => {
        const event = db.events.find((e) => e.id === eventId);
        if (!event) return null;
        const projects = db.projects.filter((p) => p.eventId === eventId);
        const ids = new Set(projects.map((p) => p.id));
        return {
          event,
          projects,
          users: db.users.filter(
            (u) => u.eventId === eventId || u.role === "admin",
          ),
          peerBallots: db.peerBallots.filter((b) => b.eventId === eventId),
          assignments: db.assignments.filter((a) => ids.has(a.projectId)),
          judgeScores: db.judgeScores.filter((s) => ids.has(s.projectId)),
          prizePick: db.prizePicks.find((p) => p.eventId === eventId) ?? null,
        };
      }),

    /** Good enough to see photos in development; the live store uses a bucket. */
    uploadImage: async (_path, bytes, contentType) =>
      `data:${contentType};base64,${Buffer.from(bytes).toString("base64")}`,
  };
}
