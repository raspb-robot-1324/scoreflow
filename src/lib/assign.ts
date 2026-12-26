import type { JudgeAssignment } from "./types";

const keyOf = ({ judgeId, projectId }: JudgeAssignment) => `${judgeId}/${projectId}`;

/**
 * Works out who judges what, so that every project has `perProject` judges and
 * the work is split evenly. Changes as little as possible: judges may already
 * be on their way.
 *
 * `fixed` assignments are never taken away. They can leave a project with more
 * judges than asked for.
 *
 * Projects are visited in the order given (booth order), and among equally
 * loaded judges the one whose last project is nearest wins, so each judge walks
 * a short route instead of crossing the room.
 */
export function shareProjects({
  projectIds,
  judgeIds,
  current,
  fixed,
  perProject,
}: {
  projectIds: string[];
  judgeIds: string[];
  current: JudgeAssignment[];
  fixed: JudgeAssignment[];
  perProject: number;
}): { add: JudgeAssignment[]; remove: JudgeAssignment[] } {
  const keep = new Set(fixed.map(keyOf));
  const judgesOf = new Map(projectIds.map((id) => [id, new Set<string>()]));
  const load = new Map(judgeIds.map((id) => [id, 0]));

  const give = (judgeId: string, projectId: string) => {
    judgesOf.get(projectId)!.add(judgeId);
    if (load.has(judgeId)) load.set(judgeId, load.get(judgeId)! + 1);
  };
  const take = (judgeId: string, projectId: string) => {
    judgesOf.get(projectId)!.delete(judgeId);
    load.set(judgeId, load.get(judgeId)! - 1);
  };
  const movable = (judgeId: string, projectId: string) =>
    load.has(judgeId) && !keep.has(keyOf({ judgeId, projectId }));

  const before = current.filter((a) => judgesOf.has(a.projectId));
  for (const { judgeId, projectId } of before) give(judgeId, projectId);

  // Too many judges: the busiest ones leave first.
  for (const projectId of projectIds) {
    const assigned = judgesOf.get(projectId)!;
    while (assigned.size > perProject) {
      const [busiest] = [...assigned]
        .filter((id) => movable(id, projectId))
        .sort((a, b) => load.get(b)! - load.get(a)!);
      if (!busiest) break;
      take(busiest, projectId);
    }
  }

  // Too few: whoever has the least to do joins.
  const lastSeen = new Map(judgeIds.map((id) => [id, -Infinity]));
  projectIds.forEach((projectId, index) => {
    const assigned = judgesOf.get(projectId)!;
    while (assigned.size < perProject) {
      const [next] = judgeIds
        .filter((id) => !assigned.has(id))
        .sort(
          (a, b) =>
            load.get(a)! - load.get(b)! || lastSeen.get(b)! - lastSeen.get(a)!,
        );
      if (!next) break;
      give(next, projectId);
      lastSeen.set(next, index);
    }
  });

  // Even out, for example when a judge joins late. Judges walk in booth order,
  // so the last tables are the ones nobody has started on.
  const fromLast = [...projectIds].reverse();
  const evenOut = () => {
    const byLoad = [...judgeIds].sort((a, b) => load.get(b)! - load.get(a)!);
    for (const busy of byLoad) {
      for (const free of [...byLoad].reverse()) {
        if (load.get(busy)! - load.get(free)! < 2) break;
        const projectId = fromLast.find((id) => {
          const assigned = judgesOf.get(id)!;
          return assigned.has(busy) && !assigned.has(free) && movable(busy, id);
        });
        if (projectId) {
          take(busy, projectId);
          give(free, projectId);
          return true;
        }
      }
    }
    return false;
  };
  while (evenOut());

  const after = projectIds.flatMap((projectId) =>
    [...judgesOf.get(projectId)!].map((judgeId) => ({ judgeId, projectId })),
  );
  const had = new Set(before.map(keyOf));
  const has = new Set(after.map(keyOf));
  return {
    add: after.filter((a) => !had.has(keyOf(a))),
    remove: before.filter((a) => !has.has(keyOf(a))),
  };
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
