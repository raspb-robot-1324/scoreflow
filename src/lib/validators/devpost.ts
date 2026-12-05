/**
 * Devpost project page validator for BrebeufHx submissions.
 */

export const DEVPOST_URL_PATTERN =
  /^(https?:\/\/)?((www|devpost)\.)?devpost\.com\/software\/[a-zA-Z0-9\-_]+/i;

export function isDevpostUrl(url: string): boolean {
  return DEVPOST_URL_PATTERN.test(url?.trim() || "");
}

export type ValidationOutcome = {
  status: "pass" | "warn" | "fail";
  message: string;
  details?: Record<string, unknown>;
};

export async function validateDevpost(
  url: string,
  timeoutMs = 12000,
): Promise<ValidationOutcome> {
  const trimmed = url?.trim() || "";
  if (!trimmed) {
    return { status: "fail", message: "Devpost URL is required." };
  }
  if (!isDevpostUrl(trimmed)) {
    return {
      status: "fail",
      message:
        "URL must be a Devpost software page (e.g. https://devpost.com/software/my-project).",
    };
  }

  const normalized = trimmed.startsWith("http")
    ? trimmed
    : `https://${trimmed}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch(normalized, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; BrebeufHxJudging/1.0; +https://brebeufhx.ca)",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    const html = await response.text();
    const lower = html.toLowerCase();
    const challenge =
      response.status === 403 ||
      lower.includes("just a moment") ||
      lower.includes("cf-browser-verification") ||
      (lower.includes("cloudflare") && lower.includes("challenge"));

    if (response.status === 404) {
      return {
        status: "fail",
        message: "Devpost project page was not found (404).",
      };
    }
    if (challenge || !response.ok) {
      return {
        status: "warn",
        message:
          "Could not verify Devpost from the server (bot protection). URL format looks fine — optional mirror only.",
      };
    }

    const looksLikeProject =
      lower.includes("software") ||
      lower.includes("built with") ||
      lower.includes("devpost") ||
      lower.includes("submitted");

    if (!looksLikeProject) {
      return {
        status: "warn",
        message:
          "Devpost URL loaded, but the page did not look like a software submission.",
      };
    }

    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return {
      status: "pass",
      message: "Devpost submission page is reachable.",
      details: {
        title: titleMatch?.[1]?.trim(),
        finalUrl: response.url,
      },
    };
  } catch {
    return {
      status: "warn",
      message: "Could not reach Devpost to verify the submission page.",
    };
  }
}
