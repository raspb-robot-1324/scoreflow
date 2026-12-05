/**
 * Deployed website checker — used when a team provides a live demo URL.
 */

export type ValidationOutcome = {
  status: "pass" | "warn" | "fail" | "skipped";
  message: string;
  details?: Record<string, unknown>;
};

const LOCALHOST_PATTERN =
  /^(https?:\/\/)?(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?/i;

export function isLikelyLocalhost(url: string): boolean {
  return LOCALHOST_PATTERN.test(url?.trim() || "");
}

export async function validateWebsite(
  url: string | undefined | null,
  timeoutMs = 12000,
): Promise<ValidationOutcome> {
  const trimmed = url?.trim() || "";
  if (!trimmed) {
    return {
      status: "skipped",
      message: "No website URL provided — skipped deploy check.",
    };
  }

  if (isLikelyLocalhost(trimmed)) {
    return {
      status: "fail",
      message:
        "Website URL points to localhost. Judges need a publicly deployed link.",
    };
  }

  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch(normalized, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": "BrebeufHx-Judging/1.0",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (response.status >= 500) {
      return {
        status: "fail",
        message: `Deployed site returned server error HTTP ${response.status}.`,
        details: { finalUrl: response.url, status: response.status },
      };
    }
    if (response.status === 404) {
      return {
        status: "fail",
        message: "Deployed website returned 404 Not Found.",
        details: { finalUrl: response.url },
      };
    }
    if (!response.ok) {
      return {
        status: "warn",
        message: `Website responded with HTTP ${response.status}.`,
        details: { finalUrl: response.url, status: response.status },
      };
    }

    const contentType = response.headers.get("content-type") || "";
    return {
      status: "pass",
      message: "Website is publicly reachable.",
      details: {
        finalUrl: response.url,
        status: response.status,
        contentType,
      },
    };
  } catch (err) {
    const name = err instanceof Error ? err.name : "Error";
    return {
      status: "fail",
      message:
        name === "AbortError"
          ? "Website check timed out — deploy may be slow or offline."
          : "Could not reach the website. Check that it is publicly deployed.",
    };
  }
}
