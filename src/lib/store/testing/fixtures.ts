import { randomUUID } from "crypto";
import { defaultRubric, emptyChecks } from "../../scoring";
import type { EventConfig, Project, User } from "../../types";
import { createLocalStore } from "../local";
import type { Store } from "../types";
import { createInMemorySupabase } from "./supabase-in-memory";

/** Every rule is tested on each: they must behave the same. */
export const STORES: [string, () => Promise<Store>][] = [
  [
    "local file store",
    async () =>
      createLocalStore({
        file: null,
        seed: () => ({
          version: 3,
          events: [],
          users: [],
          projects: [],
          peerBallots: [],
          assignments: [],
          judgeScores: [],
          prizePicks: [],
          passwords: {},
        }),
      }),
  ],
  [
    // The live database as it is until the prize migration runs.
    "Supabase before the prize migration",
    async () => (await createInMemorySupabase({ migrations: 1 })).store,
  ],
  [
    "Supabase after every migration",
    async () => (await createInMemorySupabase()).store,
  ],
];

/** Codes are unique per event, so tests can share one database. */
export function eventFixture(
  overrides: Partial<EventConfig> = {},
): EventConfig {
  const now = new Date().toISOString();
  const tag = randomUUID().slice(0, 8).toUpperCase();
  return {
    id: `event-${randomUUID()}`,
    name: "Test event",
    slug: `test-${tag.toLowerCase()}`,
    description: "",
    phase: "submission",
    participantJoinCode: `HACK-${tag}`,
    voterJoinCode: `VOTE-${tag}`,
    judgeInviteCode: `JUDGE-${tag}`,
    entrepreneurJoinCode: `ENTRE-${tag}`,
    organizerJoinCode: `ORG-${tag}`,
    peerVoteLimit: 3,
    peerVotePoints: 1,
    rubric: defaultRubric(),
    ownerId: "",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

let teamCount = 0;
export function projectFixture(
  eventId: string,
  overrides: Partial<Project> = {},
): Project {
  const now = new Date().toISOString();
  teamCount += 1;
  return {
    id: `project-${randomUUID()}`,
    eventId,
    name: `Project ${teamCount}`,
    tagline: "",
    description: "",
    inspiration: "",
    howWeBuilt: "",
    challenges: "",
    accomplishments: "",
    whatsNext: "",
    tags: [],
    builtWith: [],
    githubUrl: "",
    websiteUrl: "",
    videoUrl: "",
    imageUrls: [],
    memberNames: [],
    joinCode: `TEAM-${teamCount}`,
    checks: emptyChecks(),
    vetoed: false,
    aiFlagged: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

export function person(
  store: Store,
  role: User["role"],
  eventId?: string,
): Promise<User> {
  const tag = randomUUID().slice(0, 8);
  return store.createAccount({
    name: `${role} ${tag}`,
    email: `${tag}@example.com`,
    password: "correct horse",
    role,
    eventId,
  });
}

/** Runs `count` of these at the same time. */
export const together = <T>(
  count: number,
  work: (index: number) => Promise<T>,
) => Promise.all(Array.from({ length: count }, (_, index) => work(index)));

export const fullScores = (value: number) =>
  Object.fromEntries(defaultRubric().map((c) => [c.id, value]));
