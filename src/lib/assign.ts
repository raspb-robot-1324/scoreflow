import type { JudgeAssignment } from "./types";

/**
 * Adds the assignments needed for every project to have `perProject` judges,
 * keeping whatever is already assigned and spreading the load evenly.
 *
 * Projects are visited in the order given (booth order), and among equally
 * loaded judges the one whose last project is nearest wins, so each judge walks
 * a short route instead of crossing the room.
 */
export function distributeJudges(
  projectIds: string[],
  judgeIds: string[],
  existing: JudgeAssignment[],
  perProject: number,
): JudgeAssignment[] {
  const load = new Map(judgeIds.map((id) => [id, 0]));
  const position = new Map(projectIds.map((id, index) => [id, index]));
  const lastSeen = new Map(judgeIds.map((id) => [id, -Infinity]));
  const byProject = new Map(projectIds.map((id) => [id, new Set<string>()]));

  for (const { judgeId, projectId } of existing) {
    byProject.get(projectId)?.add(judgeId);
    if (load.has(judgeId) && position.has(projectId)) {
      load.set(judgeId, load.get(judgeId)! + 1);
    }
  }

  const added: JudgeAssignment[] = [];
  projectIds.forEach((projectId, index) => {
    const assigned = byProject.get(projectId)!;
    while (assigned.size < perProject) {
      const next = judgeIds
        .filter((id) => !assigned.has(id))
        .sort(
          (a, b) =>
            load.get(a)! - load.get(b)! || lastSeen.get(b)! - lastSeen.get(a)!,
        )[0];
      if (!next) break;
      assigned.add(next);
      load.set(next, load.get(next)! + 1);
      lastSeen.set(next, index);
      added.push({ judgeId: next, projectId });
    }
  });
  return added;
}

/** Natural booth order: 2 before 10, A2 before B1, unnumbered last. */
export function compareBooths(
  a: { boothNumber?: string; name: string },
  b: { boothNumber?: string; name: string },
): number {
  if (a.boothNumber && b.boothNumber) {
    return a.boothNumber.localeCompare(b.boothNumber, undefined, { numeric: true });
  }
  if (a.boothNumber) return -1;
  if (b.boothNumber) return 1;
  return a.name.localeCompare(b.name);
}
