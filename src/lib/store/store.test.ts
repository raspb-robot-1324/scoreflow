import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { EventConfig } from "../types";
import {
  eventFixture,
  person,
  projectFixture,
  STORES,
  together,
} from "./testing/fixtures";
import { createInMemorySupabase } from "./testing/supabase-in-memory";
import type { Store } from "./types";

describe.each(STORES)("%s", (_name, create) => {
  let store: Store;
  let event: EventConfig;

  beforeAll(async () => {
    store = await create();
  });
  beforeEach(async () => {
    event = eventFixture();
    await store.insertEvent(event);
  });

  it("gives back a project exactly as it was saved", async () => {
    const project = projectFixture(event.id, {
      name: "L'été à Montréal",
      tags: ["santé", "a, b (c)"],
      websiteUrl: "https://example.com/",
      imageUrls: ["https://example.com/1.png", "https://example.com/2.png"],
      boothNumber: "A2",
    });
    await store.insertProject(project);
    const saved = await store.getProject(project.id);
    expect(saved).toMatchObject({
      ...project,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it("clears optional fields", async () => {
    const project = projectFixture(event.id, {
      boothNumber: "4",
      videoUrl: "https://v.co/",
    });
    await store.insertProject(project);
    const cleared = await store.updateProject(project.id, {
      boothNumber: "",
      videoUrl: "",
    });
    expect(cleared?.boothNumber || undefined).toBeUndefined();
    expect(cleared?.videoUrl).toBe("");
  });

  it("refuses to overwrite a project that changed since it was read", async () => {
    const project = projectFixture(event.id);
    await store.insertProject(project);
    const read = (await store.getProject(project.id))!;
    const first = await store.updateProject(
      project.id,
      { tagline: "first" },
      { ifUpdatedAt: read.updatedAt },
    );
    expect(first?.tagline).toBe("first");
    const second = await store.updateProject(
      project.id,
      { tagline: "second" },
      { ifUpdatedAt: read.updatedAt },
    );
    expect(second).toBeNull();
    expect((await store.getProject(project.id))?.tagline).toBe("first");
  });

  it("lets someone onto only one team", async () => {
    const [a, b] = [projectFixture(event.id), projectFixture(event.id)];
    await store.insertProject(a);
    await store.insertProject(b);
    const user = await person(store, "participant", event.id);
    const claims = await Promise.all([
      store.claimTeam(user.id, a.id),
      store.claimTeam(user.id, b.id),
    ]);
    expect(claims.filter(Boolean)).toHaveLength(1);
  });

  it("keeps one ballot per voter, replaced as a whole", async () => {
    await store.updateEvent(event.id, { phase: "voting" });
    const voter = await person(store, "voter", event.id);
    const save = (projectIds: string[]) =>
      store.saveBallot({
        voterId: voter.id,
        eventId: event.id,
        projectIds,
        submittedAt: new Date().toISOString(),
      });
    await save(["a", "b", "c"]);
    await save(["d", "e", "f"]);
    expect((await store.getBallot(voter.id, event.id))?.projectIds).toEqual([
      "d",
      "e",
      "f",
    ]);
    expect((await store.getSnapshot(event.id))?.peerBallots).toHaveLength(1);
  });

  it("removes everything tied to a deleted project", async () => {
    await store.updateEvent(event.id, { phase: "judging" });
    const project = projectFixture(event.id);
    await store.insertProject(project);
    const judge = await person(store, "judge", event.id);
    const presenter = await person(store, "participant", event.id);
    await store.claimTeam(presenter.id, project.id);
    await store.addAssignments([{ judgeId: judge.id, projectId: project.id }]);
    await store.saveScore({
      judgeId: judge.id,
      projectId: project.id,
      scores: { impact: 4 },
      submittedAt: new Date().toISOString(),
    });
    await store.deleteProject(project.id);
    const snapshot = await store.getSnapshot(event.id);
    expect(snapshot?.projects).toEqual([]);
    expect(snapshot?.assignments).toEqual([]);
    expect(snapshot?.judgeScores).toEqual([]);
    expect((await store.getUser(presenter.id))?.projectId).toBeUndefined();
  });

  it("ignores assignments that already exist", async () => {
    const project = projectFixture(event.id);
    await store.insertProject(project);
    const judge = await person(store, "judge", event.id);
    const assignment = { judgeId: judge.id, projectId: project.id };
    await store.addAssignments([assignment]);
    await store.addAssignments([assignment]);
    expect(await store.listAssignmentsForJudge(judge.id)).toHaveLength(1);
  });

  it("handles accounts and passwords", async () => {
    const account = {
      name: "Noor",
      email: "noor@example.com",
      password: "first password",
      role: "unassigned" as const,
    };
    const user = await store.createAccount(account);
    await expect(store.createAccount(account)).rejects.toThrow("EMAIL_TAKEN");
    expect(await store.verifyPassword(account.email, "first password")).toBe(
      user.id,
    );
    await expect(store.verifyPassword(account.email, "nope")).rejects.toThrow(
      "BAD_CREDENTIALS",
    );
    await expect(
      store.verifyPassword("who@example.com", "nope"),
    ).rejects.toThrow("BAD_CREDENTIALS");
    await store.setPassword(user.id, "second password");
    await expect(
      store.verifyPassword(account.email, "first password"),
    ).rejects.toThrow();
    expect(await store.verifyPassword(account.email, "second password")).toBe(
      user.id,
    );
    await store.deleteAccount(user.id);
    await store.deleteAccount(user.id);
    await expect(store.verifyPassword(account.email, "second password")).rejects.toThrow("BAD_CREDENTIALS");
    expect((await store.createAccount(account)).id).not.toBe(user.id);
  });

  it("reads every page of a long list", async () => {
    // The tests use pages of 50.
    await together(103, () => store.insertProject(projectFixture(event.id)));
    const projects = await store.listProjects(event.id);
    expect(new Set(projects.map((p) => p.id)).size).toBe(103);
  });
});

describe("photo files", () => {
  it("go with their project, and only theirs", async () => {
    const { store, files } = await createInMemorySupabase({ hardened: true });
    const event = eventFixture();
    await store.insertEvent(event);
    const [mine, other] = [projectFixture(event.id), projectFixture(event.id)];
    const photo = (id: string, name: string) => store.uploadImage(`${id}/${name}.png`, new Uint8Array([1]), "image/png");
    for (const project of [mine, other]) {
      await store.insertProject(project);
      await photo(project.id, "a");
      await photo(project.id, "b");
    }
    expect(files.size).toBe(4);
    await store.deleteProject(mine.id);
    expect([...files]).toEqual(["a", "b"].map((name) => `project-images/${other.id}/${name}.png`));
  });
});
