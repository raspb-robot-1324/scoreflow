import type { CheckResult, Project } from "../types";

export type SubmissionFields = Pick<
  Project,
  | "name"
  | "tagline"
  | "description"
  | "inspiration"
  | "howWeBuilt"
  | "challenges"
  | "accomplishments"
  | "whatsNext"
  | "tags"
  | "builtWith"
  | "githubUrl"
  | "memberIds"
  | "memberNames"
>;

/**
 * On-platform "Devpost replacement" completeness check.
 * Teams must ship their write-up here even if they also keep a Devpost page.
 */
export function validateSubmissionCompleteness(
  project: SubmissionFields,
): CheckResult {
  const missing: string[] = [];

  if (!project.name?.trim()) missing.push("title");
  if (!project.tagline?.trim()) missing.push("tagline");
  if (!project.description?.trim() || project.description.trim().length < 40) {
    missing.push("about/description (min ~40 chars)");
  }
  if (!project.inspiration?.trim()) missing.push("inspiration");
  if (!project.howWeBuilt?.trim()) missing.push("how we built it");
  if (!project.githubUrl?.trim()) missing.push("GitHub link");
  if (!project.tags?.length) missing.push("tags");
  if (!project.builtWith?.length) missing.push("built-with technologies");

  const memberCount =
    (project.memberIds?.length ?? 0) + (project.memberNames?.length ?? 0);
  if (memberCount < 1) missing.push("at least one team member");

  const optionalFilled = [
    project.challenges?.trim(),
    project.accomplishments?.trim(),
    project.whatsNext?.trim(),
  ].filter(Boolean).length;

  if (missing.length > 0) {
    return {
      status: "fail",
      message: `Submission incomplete — missing: ${missing.join(", ")}.`,
      checkedAt: new Date().toISOString(),
      details: { missing, optionalFilled },
    };
  }

  if (optionalFilled < 2) {
    return {
      status: "warn",
      message:
        "Core submission is filled. Add challenges / accomplishments / what's next for a stronger write-up.",
      checkedAt: new Date().toISOString(),
      details: { missing, optionalFilled },
    };
  }

  return {
    status: "pass",
    message: "On-platform submission looks complete (title, story, tags, tech, GitHub, team).",
    checkedAt: new Date().toISOString(),
    details: { optionalFilled },
  };
}
