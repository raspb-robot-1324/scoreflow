import { randomUUID, scryptSync, timingSafeEqual } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { AppError } from "../errors";
import { canFormTeams } from "../phase-access";
import { createSeedData, type LocalData, TEST_LOGINS } from "../seed";
import type { EventConfig, Project, User } from "../types";
import { blankProject, teamNameOf } from "../team";
import { constraintsOf, MAX_DRAWS, pickTheme, themesOf } from "../themes";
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
        if (parsed.version === 5) return (memory.data = parsed);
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

  /** The same rules as `bhx_draw()` in the live database. */
  function requireDrawOpen(db: LocalData, eventId: string, teamId: string, userId: string) {
    const event = db.events.find((e) => e.id === eventId);
    if (!event?.themesReleased || !canFormTeams(event.phase)) throw new AppError("DRAW_CLOSED");
    const user = db.users.find((u) => u.id === userId);
    if (user?.role !== "participant" || user.projectId !== teamId || user.eventId !== eventId) {
      throw new AppError("NOT_ON_TEAM");
    }
    const pick = (not?: string) => {
      const taken = db.draws.filter((d) => d.eventId === eventId && d.teamId && d.teamId !== teamId);
      const id = pickTheme(constraintsOf(event).map((t) => t.id), taken.map((d) => d.themeId), not);
      if (!id) throw new AppError("DRAW_CLOSED");
      return id;
    };
    return { event, pick };
  }

  /** Only draws follow people around. A theme they chose doesn't. */
  const linkDraw = (db: LocalData, teamId: string) => {
    const draw = db.draws.find((d) => d.teamId === teamId);
    if (!draw?.draws) return;
    for (const user of db.users) if (user.projectId === teamId) db.drawPeople[user.id] = draw.id;
  };

  const forgetDraw = (db: LocalData, drawId: string) => {
    for (const [userId, id] of Object.entries(db.drawPeople)) {
      if (id === drawId) delete db.drawPeople[userId];
    }
  };

  const teammates = (db: LocalData, teamId: string) =>
    db.users.filter((u) => u.projectId === teamId);

  /** What these people drew with another team, if it's still on the list. */
  const earlierDraw = (db: LocalData, event: EventConfig, people: User[]) =>
    people
      .map((u) => db.draws.find((d) => d.id === db.drawPeople[u.id]))
      .filter((d) => d !== undefined)
      .filter((d) => d.eventId === event.id && constraintsOf(event).some((t) => t.id === d.themeId))
      .sort((a, b) => b.draws - a.draws || a.drawnAt.localeCompare(b.drawnAt))[0];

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
          if (user.projectId) linkDraw(db, user.projectId);
        }
        return user;
      }),
    claimTeam: (userId, projectId) =>
      write((db) => {
        const user = db.users.find((u) => u.id === userId);
        if (!user || user.projectId) return false;
        user.projectId = projectId;
        linkDraw(db, projectId);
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
        delete db.drawPeople[userId];
        db.peerBallots = db.peerBallots.filter((b) => b.voterId !== userId);
        db.assignments = db.assignments.filter((a) => a.judgeId !== userId);
        db.judgeScores = db.judgeScores.filter((s) => s.judgeId !== userId);
        db.prizePicks = db.prizePicks.filter((p) => p.pickedBy !== userId);
      }),

    listProjects: (eventId) =>
      read((db) => db.projects.filter((p) => p.eventId === eventId && p.started)),
    getProject: (id) =>
      read((db) => db.projects.find((p) => p.id === id && p.started) ?? null),
    getTeam: (id) => read((db) => db.projects.find((p) => p.id === id) ?? null),
    findTeamByJoinCode: (eventId, code) =>
      read(
        (db) =>
          db.projects.find((p) => p.eventId === eventId && p.joinCode === code) ??
          null,
      ),
    insertTeam: (project) =>
      write((db) => {
        assertBoothFree(db, project);
        db.projects.push(project);
      }),
    startProject: (teamId, name) =>
      write((db) => {
        const team = db.projects.find((p) => p.id === teamId);
        if (!team || team.started) return false;
        Object.assign(team, { started: true, name, updatedAt: now(team.updatedAt) });
        return true;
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
    clearProject: (id) =>
      write((db) => {
        const team = db.projects.find((p) => p.id === id);
        if (!team) return;
        Object.assign(team, { teamName: teamNameOf(team), ...blankProject(now(team.updatedAt)) });
        db.assignments = db.assignments.filter((a) => a.projectId !== id);
        db.judgeScores = db.judgeScores.filter((s) => s.projectId !== id);
        db.prizePicks = db.prizePicks.filter((p) => p.projectId !== id);
      }),
    deleteTeam: (id) =>
      write((db) => {
        for (const draw of db.draws) if (draw.teamId === id) draw.teamId = "";
        db.projects = db.projects.filter((p) => p.id !== id);
        db.assignments = db.assignments.filter((a) => a.projectId !== id);
        db.judgeScores = db.judgeScores.filter((s) => s.projectId !== id);
        db.prizePicks = db.prizePicks.filter((p) => p.projectId !== id);
        for (const user of db.users) {
          if (user.projectId === id) user.projectId = undefined;
        }
      }),

    getDraw: (teamId) => read((db) => db.draws.find((d) => d.teamId === teamId) ?? null),
    chooseTheme: (eventId, teamId, userId, themeId) =>
      write((db) => {
        const draw = db.draws.find((d) => d.teamId === teamId);
        if (draw?.draws) return;
        const { event } = requireDrawOpen(db, eventId, teamId, userId);
        if (!themesOf(event).some((t) => t.id === themeId)) throw new AppError("THEME_GONE");
        if (teammates(db, teamId).every((u) => earlierDraw(db, event, [u]))) {
          throw new AppError("DRAW_LOCKED");
        }
        const chosen = { themeId, drawnBy: userId, drawnAt: now() };
        if (draw) Object.assign(draw, chosen);
        else db.draws.push({ id: randomUUID(), eventId, teamId, draws: 0, carried: false, ...chosen });
      }),
    drawTheme: (eventId, teamId, userId) =>
      write((db) => {
        const existing = db.draws.find((d) => d.teamId === teamId);
        if (existing?.draws) return;
        const { event, pick } = requireDrawOpen(db, eventId, teamId, userId);
        const earlier = earlierDraw(db, event, teammates(db, teamId));
        const draw = {
          themeId: earlier?.themeId ?? pick(),
          previousId: earlier?.previousId,
          draws: earlier?.draws ?? 1,
          carried: Boolean(earlier),
          drawnBy: userId,
          drawnAt: now(),
        };
        if (existing) Object.assign(existing, draw);
        else db.draws.push({ id: randomUUID(), eventId, teamId, ...draw });
        linkDraw(db, teamId);
      }),
    redrawTheme: (teamId, userId) =>
      write((db) => {
        const draw = db.draws.find((d) => d.teamId === teamId);
        if (!draw?.draws || draw.draws >= MAX_DRAWS) return;
        const { pick } = requireDrawOpen(db, draw.eventId, teamId, userId);
        draw.previousId = draw.themeId;
        draw.themeId = pick(draw.previousId);
        draw.draws += 1;
        draw.drawnBy = userId;
        draw.drawnAt = now();
      }),
    resetDraws: (eventId, themeIds) =>
      write((db) => {
        for (const draw of db.draws) {
          if (draw.eventId !== eventId || !themeIds.includes(draw.themeId)) continue;
          Object.assign(draw, { themeId: "", previousId: undefined, draws: 0, carried: false });
          forgetDraw(db, draw.id);
        }
      }),
    clearDraw: (teamId) =>
      write((db) => {
        const draw = db.draws.find((d) => d.teamId === teamId);
        if (!draw) return;
        db.draws = db.draws.filter((d) => d !== draw);
        forgetDraw(db, draw.id);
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
        const teams = db.projects.filter((p) => p.eventId === eventId);
        const projects = teams.filter((p) => p.started);
        const ids = new Set(projects.map((p) => p.id));
        return {
          event,
          projects,
          teams,
          draws: db.draws.filter((d) => d.eventId === eventId && d.teamId),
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
