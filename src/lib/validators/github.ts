/**
 * GitHub repository validator — adapted from Hack Club Podium.
 * Instant: URL shape. Live: GitHub REST API existence check.
 */

export const GITHUB_URL_PATTERN =
  /^(https?:\/\/)?(www\.)?github\.com\/([a-zA-Z0-9\-_]+)\/([a-zA-Z0-9\-_.]+)/i;

export function isGitHubUrl(url: string): boolean {
  return GITHUB_URL_PATTERN.test(url?.trim() || "");
}

export function parseGitHubUrl(
  url: string,
): { owner: string; repo: string } | null {
  const m = GITHUB_URL_PATTERN.exec(url?.trim() || "");
  if (!m) return null;
  return {
    owner: m[3],
    repo: m[4].replace(/\.git$/, ""),
  };
}

export type ValidationOutcome = {
  status: "pass" | "warn" | "fail";
  message: string;
  details?: Record<string, unknown>;
};

export async function validateGitHubRepo(
  repoUrl: string,
  timeoutMs = 10000,
): Promise<ValidationOutcome> {
  const parsed = parseGitHubUrl(repoUrl);
  if (!parsed) {
    return {
      status: "fail",
      message:
        "Repository URL must be a public GitHub URL (e.g. github.com/owner/repo).",
    };
  }

  const { owner, repo } = parsed;
  const apiUrl = `https://api.github.com/repos/${owner}/${repo}`;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "BrebeufHx-Judging",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch(apiUrl, {
      headers,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (response.status === 200) {
      const data = (await response.json()) as {
        private?: boolean;
        default_branch?: string;
        language?: string;
        stargazers_count?: number;
        description?: string | null;
      };
      if (data.private) {
        return {
          status: "warn",
          message: `${owner}/${repo} exists but appears private. Judges may not access it.`,
          details: { owner, repo, private: true },
        };
      }
      return {
        status: "pass",
        message: `GitHub repo ${owner}/${repo} is public and reachable.`,
        details: {
          owner,
          repo,
          defaultBranch: data.default_branch,
          language: data.language,
          stars: data.stargazers_count,
          description: data.description,
        },
      };
    }
    if (response.status === 404) {
      return {
        status: "fail",
        message: `Repository ${owner}/${repo} was not found. Make sure it is public.`,
      };
    }
    return {
      status: "warn",
      message: `Could not fully verify ${owner}/${repo} (GitHub returned ${response.status}).`,
    };
  } catch {
    return {
      status: "warn",
      message: `Could not reach GitHub to verify ${owner}/${repo}.`,
    };
  }
}

export async function checkGitHubCI(
  repoUrl: string,
  timeoutMs = 10000,
): Promise<ValidationOutcome> {
  const parsed = parseGitHubUrl(repoUrl);
  if (!parsed) {
    return { status: "fail", message: "Invalid GitHub URL for CI check." };
  }

  const { owner, repo } = parsed;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "BrebeufHx-Judging",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const [workflowsRes, checksRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${owner}/${repo}/actions/workflows`, {
        headers,
        signal: controller.signal,
      }),
      fetch(
        `https://api.github.com/repos/${owner}/${repo}/commits/HEAD/status`,
        { headers, signal: controller.signal },
      ),
    ]);
    clearTimeout(timer);

    let workflowCount = 0;
    if (workflowsRes.ok) {
      const body = (await workflowsRes.json()) as { total_count?: number };
      workflowCount = body.total_count ?? 0;
    }

    let commitState = "unknown";
    if (checksRes.ok) {
      const body = (await checksRes.json()) as { state?: string };
      commitState = body.state ?? "unknown";
    }

    // Look for common lint/config files as a soft quality signal
    const lintPaths = [
      ".eslintrc.json",
      ".eslintrc.js",
      "eslint.config.js",
      "eslint.config.mjs",
      ".github/workflows",
      "package.json",
    ];
    const found: string[] = [];
    for (const path of lintPaths.slice(0, 4)) {
      const res = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contents/${path}`,
        { headers },
      );
      if (res.status === 200) found.push(path);
    }

    if (workflowCount > 0 || commitState === "success") {
      return {
        status: "pass",
        message:
          commitState === "failure"
            ? `CI workflows found, but latest commit status is failing (${commitState}).`
            : `CI/lint signals look healthy (${workflowCount} workflow(s); commit status: ${commitState}).`,
        details: { workflowCount, commitState, foundConfigs: found },
      };
    }

    if (found.length > 0) {
      return {
        status: "warn",
        message: `No GitHub Actions runs found, but lint/config files detected (${found.join(", ")}).`,
        details: { workflowCount, commitState, foundConfigs: found },
      };
    }

    return {
      status: "warn",
      message:
        "No CI workflows or lint config detected. Encourage teams to add lint/tests.",
      details: { workflowCount, commitState, foundConfigs: found },
    };
  } catch {
    return {
      status: "warn",
      message: "Could not inspect GitHub CI/lint status right now.",
    };
  }
}
