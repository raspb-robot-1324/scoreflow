import { checkGitHubCI, validateGitHubRepo } from "./validators/github";
import { validateWebsite } from "./validators/website";
import { validateSubmissionCompleteness } from "./validators/submission";
import type { Project, ProjectChecks } from "./types";

function stamp(
  outcome: {
    status: ProjectChecks["github"]["status"];
    message: string;
    details?: Record<string, unknown>;
    checkedAt?: string;
  },
) {
  return {
    status: outcome.status,
    message: outcome.message,
    details: outcome.details,
    checkedAt: outcome.checkedAt ?? new Date().toISOString(),
  };
}

export async function runProjectChecks(
  project: Pick<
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
    | "websiteUrl"
    | "memberIds"
    | "memberNames"
  >,
): Promise<ProjectChecks> {
  const submission = validateSubmissionCompleteness(project);

  const [github, website, ci] = await Promise.all([
    validateGitHubRepo(project.githubUrl),
    validateWebsite(project.websiteUrl),
    project.githubUrl
      ? validateGitHubRepo(project.githubUrl).then((g) =>
          g.status === "fail"
            ? Promise.resolve({
                status: "fail" as const,
                message: "Skipped CI check because GitHub repo check failed.",
              })
            : checkGitHubCI(project.githubUrl),
        )
      : Promise.resolve({
          status: "fail" as const,
          message: "Add a GitHub URL to run CI/lint checks.",
        }),
  ]);

  return {
    github: stamp(github),
    submission: stamp(submission),
    website: stamp(website),
    ci: stamp(ci),
  };
}
