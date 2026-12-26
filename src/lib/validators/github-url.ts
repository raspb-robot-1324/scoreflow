const REPO_PATTERN =
  /^(?:https?:\/\/)?(?:www\.)?github\.com\/([a-z0-9-]+)\/([a-z0-9-_.]+)/i;

export function parseGitHubUrl(
  url: string,
): { owner: string; repo: string } | null {
  const match = REPO_PATTERN.exec(url.trim());
  if (!match) return null;
  const repo = match[2].replace(/\.git$/i, "");
  return repo ? { owner: match[1], repo } : null;
}
