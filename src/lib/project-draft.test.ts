import { randomUUID } from "crypto";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "./api";
import { AppError } from "./errors";
import { ProjectDraft, type Save } from "./project-draft";
import type { FieldName } from "./project-fields";
import { saveFieldsSchema } from "./schemas";
import { createSeedData } from "./seed";
import { saveFields } from "./services/projects";
import { setStoreForTests } from "./store";
import { createLocalStore } from "./store/local";
import type { User } from "./types";
import { editorProject, type EditorProject } from "./views";

const seed = createSeedData();
seed.events[0].phase = "submission";
const eventId = seed.events[0].id;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const settle = () => vi.advanceTimersByTimeAsync(120_000);

const store = createLocalStore({ file: null, seed: () => seed });
let user: User;

async function newProject() {
  const id = `project-${randomUUID()}`;
  user = { ...seed.users[0], role: "participant", projectId: id };
  const empty = { tagline: "", description: "", inspiration: "", boothNumber: undefined };
  await store.insertProject({ ...seed.projects[0], ...empty, id, name: "Start", joinCode: id });
}
const page = async () => editorProject((await store.getProject(user.projectId!))!);

/** The real save rules behind a network that can be slow or lose things. */
async function server(save: Save): Promise<EditorProject> {
  const { changes, base } = saveFieldsSchema.parse(JSON.parse(JSON.stringify(save)));
  try {
    return editorProject(await saveFields(user, user.projectId!, changes, base));
  } catch (error) {
    const { code, details } = error as AppError;
    throw new ApiError(code, details);
  }
}

function device() {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
}

beforeAll(() => setStoreForTests(store));
afterAll(() => setStoreForTests(null));
beforeEach(async () => {
  vi.useFakeTimers();
  await newProject();
});
afterEach(() => void vi.useRealTimers());

const slow = (ms: number) => async (save: Save) => {
  const saved = await server(save);
  await sleep(ms);
  return saved;
};
const text = (draft: ProjectDraft, field: FieldName = "description") => draft.getSnapshot().values[field];

it("typing while a save is on its way isn't a teammate's change", async () => {
  const draft = new ProjectDraft(await page(), slow(1500), device);
  draft.attach();
  draft.edit("description", "First words");
  await vi.advanceTimersByTimeAsync(1300);
  draft.edit("description", "First words and more");
  await settle();
  expect(draft.getSnapshot()).toMatchObject({ conflicts: {}, status: "saved" });
  expect((await page()).description).toBe("First words and more");
});

it("text deleted while a save is on its way stays deleted", async () => {
  const draft = new ProjectDraft(await page(), slow(1500), device);
  draft.attach();
  draft.edit("description", "Oops");
  await vi.advanceTimersByTimeAsync(1300);
  draft.edit("description", "");
  await settle();
  expect(text(draft)).toBe("");
  expect((await page()).description).toBe("");
});

it("a page loaded before the last save doesn't bring old text back", async () => {
  const before = await page();
  const draft = new ProjectDraft(before, slow(50), device);
  draft.attach();
  draft.edit("description", "Newer");
  await settle();
  draft.receive(before);
  expect(text(draft)).toBe("Newer");
  draft.edit("description", "Newer still");
  await settle();
  expect(draft.getSnapshot().conflicts).toEqual({});
});

it("teammates can write in different fields at once", async () => {
  const start = await page();
  const [a, b] = [new ProjectDraft(start, slow(700), device), new ProjectDraft(start, slow(400), device)];
  a.attach();
  b.attach();
  a.edit("description", "From A");
  b.edit("inspiration", "From B");
  await settle();
  expect([a.getSnapshot().conflicts, b.getSnapshot().conflicts]).toEqual([{}, {}]);
  expect(await page()).toMatchObject({ description: "From A", inspiration: "From B" });
});

it.each(["mine", "theirs"] as const)("a real clash is still caught, and %s wins if chosen", async (choice) => {
  const start = await page();
  const [a, b] = [new ProjectDraft(start, slow(100), device), new ProjectDraft(start, slow(100), device)];
  a.attach();
  b.attach();
  a.edit("description", "From A");
  await settle();
  b.edit("description", "From B");
  await settle();
  expect(b.getSnapshot().conflicts).toEqual({ description: "From A" });
  expect((await page()).description).toBe("From A");
  b.resolve("description", choice);
  await settle();
  expect(b.getSnapshot()).toMatchObject({ conflicts: {}, status: "saved" });
  expect((await page()).description).toBe(choice === "mine" ? "From B" : "From A");
});

it("stops, and keeps nothing, when the project is deleted meanwhile", async () => {
  const kept = device();
  const send = vi.fn(server);
  const draft = new ProjectDraft(await page(), send, () => kept);
  const key = `bhx-draft:${user.projectId}`;
  draft.attach();
  draft.edit("description", "Still writing");
  expect(kept.getItem(key)).not.toBeNull();
  await store.deleteProject(user.projectId!);
  await settle();
  expect(draft.getSnapshot().status).toBe("gone");
  draft.edit("description", "And more");
  draft.detach();
  await settle();
  expect(send).toHaveBeenCalledTimes(1);
  expect(draft.hasUnsaved()).toBe(false);
  expect(kept.getItem(key)).toBeNull();
});

it("doesn't save on the way out after its owner deleted it", async () => {
  const kept = device();
  const send = vi.fn(server);
  const draft = new ProjectDraft(await page(), send, () => kept);
  draft.attach();
  draft.edit("description", "Typed just before deleting");
  draft.discard();
  draft.detach();
  await settle();
  expect(send).not.toHaveBeenCalled();
  expect(kept.getItem(`bhx-draft:${user.projectId}`)).toBeNull();
});

it("typing works again when an organizer reopens submissions", async () => {
  const draft = new ProjectDraft(await page(), slow(50), device);
  draft.attach();
  await store.updateEvent(eventId, { phase: "voting" });
  draft.edit("description", "Too late");
  await settle();
  expect(draft.getSnapshot().status).toBe("closed");
  draft.detach();
  await store.updateEvent(eventId, { phase: "submission" });
  draft.attach();
  await settle();
  expect((await page()).description).toBe("Too late");
});

/** Same numbers every run, so a failure can be repeated. */
function dice(seedNumber: number) {
  let state = seedNumber;
  const next = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
  return { next, chance: (p: number) => next() < p, upTo: (n: number) => Math.floor(next() * n) };
}

it("one person on bad wifi never clashes with themselves or loses a word", async () => {
  for (let run = 1; run <= 150; run += 1) {
    const { chance, upTo } = dice(run);
    await newProject();
    const storage = device();
    const seen = [await page()];
    let goodWifi = false;

    /** A browser tab. Once closed, nothing it was waiting for reaches it. */
    const openTab = (project: EditorProject) => {
      const tab = { alive: true, draft: null as unknown as ProjectDraft };
      const guard = async <T,>(work: Promise<T>): Promise<T> => {
        const settled = await work.then(
          (value) => () => value,
          (error) => () => {
            throw error;
          },
        );
        return tab.alive ? settled() : new Promise<never>(() => undefined);
      };
      tab.draft = new ProjectDraft(
        project,
        (save) =>
          guard(
            (async () => {
              await sleep(upTo(goodWifi ? 200 : 2500));
              if (!goodWifi && chance(0.15)) throw new ApiError("OFFLINE");
              const saved = await server(save);
              await sleep(upTo(goodWifi ? 200 : 2500));
              if (!goodWifi && chance(0.2)) throw new ApiError("OFFLINE");
              return saved;
            })(),
          ),
        () => {
          if (!tab.alive) throw new Error("closed");
          return storage;
        },
      );
      tab.draft.attach();
      return tab;
    };

    let tab = openTab(seen[0]);
    const typed: Partial<Record<FieldName, string>> = {};
    const fields = ["name", "tagline", "description", "inspiration"] as const;
    const nothingWrong = (when: string) => {
      const { conflicts, values } = tab.draft.getSnapshot();
      expect(conflicts, `run ${run}, ${when}`).toEqual({});
      expect(values, `run ${run}, ${when}`).toMatchObject(typed);
    };

    for (let step = 0; step < 60; step += 1) {
      const what = upTo(20);
      if (what < 14) {
        const field = fields[upTo(fields.length)];
        typed[field] = `${typed[field] ?? ""}${field[0]}${step}`;
        tab.draft.edit(field, typed[field]);
      } else if (what < 16) {
        // A background refresh, sometimes one that was overtaken by a save.
        seen.push(await page());
        tab.draft.receive(chance(0.5) ? seen[upTo(seen.length)] : seen[seen.length - 1]);
      } else if (what < 18) {
        // Another page of the app, then Back, which shows the page as first loaded.
        tab.draft.detach();
        await vi.advanceTimersByTimeAsync(upTo(3000));
        tab.draft.attach();
        tab.draft.receive(seen[0]);
      } else if (what === 18) {
        // The tab is closed or reloaded, whatever was on its way.
        const fresh = await page();
        tab.alive = false;
        await vi.advanceTimersByTimeAsync(upTo(1000));
        tab = openTab(fresh);
        tab.draft.receive(fresh);
      }
      await vi.advanceTimersByTimeAsync(upTo(1800));
      nothingWrong(`step ${step}`);
    }
    goodWifi = true;
    await settle();
    nothingWrong("at the end");
    expect(tab.draft.getSnapshot().status, `run ${run}`).toBe("saved");
    expect(await page(), `run ${run}`).toMatchObject(typed);
  }
});
