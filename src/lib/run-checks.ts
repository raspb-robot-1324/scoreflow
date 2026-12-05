import { checkGitHubCI, validateGitHubRepo } from "./validators/github";
import { validateDevpost } from "./validators/devpost";
import { validateWebsite } from "./validators/website";
import type { ProjectChecks } from "./types";

function stamp(
  outcome: { status: ProjectChecks["github"]["status"]; message: string; details?: Record<string, unknown> },
) {
  return {
    status: outcome.status,
    message: outcome.message,
    details: outcome.details,
    checkedAt: new Date().toISOString(),
  };
}

export async function runProjectChecks(input: {
  githubUrl: string;
  devpostUrl: string;
  websiteUrl?: string;
}): Promise<ProjectChecks> {
  const [github, devpost, website, ci] = await Promise.all([
    validateGitHubRepo(input.githubUrl),
    validateDevpost(input.devpostUrl),
    validateWebsite(input.websiteUrl),
    validateGitHubRepo(input.githubUrl).then((g) =>
      g.status === "fail"
        ? Promise.resolve({
            status: "fail" as const,
            message: "Skipped CI check because GitHub repo check failed.",
          })
        : checkGitHubCI(input.githubUrl),
    ),
  ]);

  return {
    github: stamp(github),
    devpost: stamp(devpost),
    website: stamp(website),
    ci: stamp(ci),
  };
}
