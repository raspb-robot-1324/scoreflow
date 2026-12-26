import { AppError } from "../errors";
import { canScore, isStaff } from "../phase-access";
import { computeJudgeScore, roundScore } from "../scoring";
import { getStore } from "../store";
import type { JudgeScore, User } from "../types";

export async function saveScore(
  user: User,
  input: { projectId: string; scores: Record<string, number>; notes?: string },
): Promise<{ score: JudgeScore; total: number }> {
  if (!isStaff(user)) throw new AppError("JUDGES_ONLY");

  const store = await getStore();
  const project = await store.getProject(input.projectId);
  if (!project) throw new AppError("PROJECT_NOT_FOUND");
  if (project.vetoed) throw new AppError("PROJECT_DISQUALIFIED");

  if (user.role === "judge") {
    const assignments = await store.listAssignmentsForJudge(user.id);
    if (!assignments.some((a) => a.projectId === project.id)) {
      throw new AppError("NOT_ASSIGNED");
    }
  }

  const event = await store.getEvent(project.eventId);
  if (!event) throw new AppError("EVENT_NOT_FOUND");
  if (!canScore(event.phase, user)) throw new AppError("JUDGING_CLOSED");

  // Keep only the current criteria, so nothing stale is stored.
  const scores: Record<string, number> = {};
  for (const criterion of event.rubric) {
    const value = input.scores[criterion.id];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new AppError("SCORE_INCOMPLETE", { criterion: criterion.name });
    }
    if (value < 0 || value > criterion.maxScore) {
      throw new AppError("SCORE_OUT_OF_RANGE", {
        criterion: criterion.name,
        max: criterion.maxScore,
      });
    }
    scores[criterion.id] = value;
  }

  const score: JudgeScore = {
    judgeId: user.id,
    projectId: project.id,
    scores,
    notes: input.notes?.trim() || undefined,
    submittedAt: new Date().toISOString(),
  };
  await store.saveScore(score);
  return { score, total: roundScore(computeJudgeScore(scores, event.rubric)) };
}
