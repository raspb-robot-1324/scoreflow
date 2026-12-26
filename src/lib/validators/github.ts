import type { CheckResult } from "../types";
import { parseGitHubUrl } from "./github-url";

const TIMEOUT_MS = 8000;

const at = (result: Omit<CheckResult, "checkedAt">): CheckResult => ({
  ...result,
  checkedAt: new Date().toISOString(),
});

/**
 * Is the repository there and public? Asks github.com itself rather than the
 * API: the API allows 60 calls an hour per address without a token, which a room
 * full of teams saving at the deadline would use up in a minute.
 */
export async function checkRepository(url: string): Promise<CheckResult> {
  if (!url) {
    return at({ status: "skipped", code: "noUrl", message: "No GitHub link." });
  }
  const parsed = parseGitHubUrl(url);
  if (!parsed) {
    return at({
      status: "fail",
      code: "githubInvalid",
      message: "This isn't a link to a GitHub repository.",
    });
  }
  try {
    const response = await fetch(
      `https://github.com/${parsed.owner}/${parsed.repo}`,
      { method: "HEAD", signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (response.ok) {
      return at({
        status: "pass",
        code: "githubOk",
        message: "The repository is public.",
      });
    }
    if (response.status === 404) {
      return at({
        status: "fail",
        code: "githubNotFound",
        message: "The repository is private or doesn't exist.",
      });
    }
  } catch {
    // Fall through: GitHub being slow is not the team's fault.
  }
  return at({
    status: "warn",
    code: "githubUnverified",
    message: "GitHub didn't answer. Try again.",
  });
}

const LINT_CONFIG =
  /^(\.eslintrc(\..+)?|eslint\.config\.\w+|biome\.jsonc?|\.prettierrc(\..+)?|ruff\.toml|\.flake8|\.pylintrc|pyproject\.toml|\.golangci\.ya?ml|clippy\.toml)$/i;

/** Soft signal for judges: does the repo have CI workflows or a linter? */
export async function checkTooling(url: string): Promise<CheckResult> {
  const parsed = parseGitHubUrl(url);
  if (!parsed) {
    return at({ status: "skipped", code: "noUrl", message: "No GitHub link." });
  }
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "BrebeufHx-Judging",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const contents = async (path: string): Promise<{ name: string }[]> => {
    const response = await fetch(
      `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/contents/${path}`,
      { headers, signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (response.status === 404) return [];
    if (!response.ok) throw new Error(`GitHub ${response.status}`);
    const body: unknown = await response.json();
    return Array.isArray(body) ? body : [];
  };

  try {
    const root = await contents("");
    const workflows = root.some((file) => file.name === ".github")
      ? await contents(".github/workflows")
      : [];
    if (workflows.length > 0) {
      return at({ status: "pass", code: "ciOk", message: "Runs CI workflows." });
    }
    if (root.some((file) => LINT_CONFIG.test(file.name))) {
      return at({
        status: "warn",
        code: "ciConfigOnly",
        message: "Has a linter config, but no CI workflow.",
      });
    }
    return at({
      status: "warn",
      code: "ciNone",
      message: "No CI workflow or linter config.",
    });
  } catch {
    return at({
      status: "pending",
      code: "ciUnverified",
      message: "GitHub's hourly limit was reached. Try again later.",
    });
  }
}
