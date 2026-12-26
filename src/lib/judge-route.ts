import type { RouteStop } from "@/components/judging/route-list";
import { compareBooths } from "./assign";
import { computeJudgeScore, roundScore } from "./scoring";
import { getStore } from "./store";
import type { EventConfig } from "./types";

/** A judge's assigned projects in booth order, with their own scores. */
export async function loadRoute(event: EventConfig, judgeId: string): Promise<RouteStop[]> {
  const store = await getStore();
  const [projects, assignments, scores] = await Promise.all([
    store.listProjects(event.id),
    store.listAssignmentsForJudge(judgeId),
    store.listScoresByJudge(judgeId),
  ]);
  const mine = new Set(assignments.map((a) => a.projectId));
  const byProject = new Map(scores.map((s) => [s.projectId, s]));
  return projects
    .filter((project) => mine.has(project.id))
    .sort(compareBooths)
    .map((project) => {
      const score = byProject.get(project.id);
      const complete =
        score && event.rubric.every((c) => typeof score.scores[c.id] === "number");
      return {
        id: project.id,
        name: project.name,
        tagline: project.tagline,
        booth: project.boothNumber,
        score: complete ? roundScore(computeJudgeScore(score.scores, event.rubric)) : null,
        vetoed: project.vetoed,
      };
    });
}

/** Next one to score after this one, wrapping around to those skipped earlier. */
export function nextStop(stops: RouteStop[], currentId: string): RouteStop | null {
  const at = stops.findIndex((stop) => stop.id === currentId);
  const ahead = [...stops.slice(at + 1), ...stops.slice(0, Math.max(at, 0))];
  return ahead.find((stop) => stop.score === null && !stop.vetoed) ?? null;
}
