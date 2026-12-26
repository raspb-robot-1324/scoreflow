import type { CheckResult } from "../types";
import { isLocalHostname, resolvesPublicly } from "./network";

const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 5;

const at = (result: Omit<CheckResult, "checkedAt">): CheckResult => ({
  ...result,
  checkedAt: new Date().toISOString(),
});

const DOWN = {
  status: "fail",
  code: "siteDown",
  message: "The site can't be reached.",
} as const;

/**
 * Checks that a team's demo link opens. The address comes from participants, so
 * every hop is verified to be public before we contact it.
 */
export async function checkWebsite(url: string): Promise<CheckResult> {
  if (!url) {
    return at({ status: "skipped", code: "noUrl", message: "No website link." });
  }

  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    let current = new URL(url);
    if (isLocalHostname(current.hostname)) {
      return at({
        status: "fail",
        code: "siteLocalhost",
        message: "The link points to someone's own computer.",
      });
    }

    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (!(await resolvesPublicly(current.hostname))) return at(DOWN);
      const response = await fetch(current, {
        redirect: "manual",
        headers: { "User-Agent": "BrebeufHx-Judging", Accept: "text/html" },
        signal,
      });
      await response.body?.cancel();

      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location) {
        current = new URL(location, current);
        if (!/^https?:$/.test(current.protocol)) return at(DOWN);
        continue;
      }
      if (response.ok) {
        return at({ status: "pass", code: "siteOk", message: "The site opens." });
      }
      if (response.status === 404 || response.status >= 500) return at(DOWN);
      break;
    }
    return at({
      status: "warn",
      code: "siteUnverified",
      message: "The site answered, but not with a normal page.",
    });
  } catch {
    return at(DOWN);
  }
}
