import type { ErrorCode } from "./errors";

export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode | "OFFLINE",
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}

const TIMEOUT_MS = 20_000;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function attempt<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new ApiError("OFFLINE");
  }
  const body = (await response.json().catch(() => null)) as
    | (T & { error?: { code: ErrorCode; details?: Record<string, unknown> } })
    | null;
  if (response.ok && body) return body;
  if (body?.error) throw new ApiError(body.error.code, body.error.details);
  throw new ApiError(response.status >= 500 ? "UNAVAILABLE" : "UNEXPECTED");
}

/**
 * Calls the app's API. PUT and PATCH save the same thing however often they run,
 * so on flaky venue wifi they are retried before anyone is bothered.
 */
export async function api<T = unknown>(
  method: "POST" | "PUT" | "PATCH",
  path: string,
  body?: unknown,
): Promise<T> {
  const init: RequestInit =
    body instanceof Blob
      ? { method, body }
      : {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body ?? {}),
        };
  const retries = method === "POST" ? 0 : 2;
  for (let tries = 0; ; tries += 1) {
    try {
      return await attempt<T>(path, init);
    } catch (error) {
      const passing =
        error instanceof ApiError &&
        (error.code === "OFFLINE" || error.code === "UNAVAILABLE");
      if (!passing || tries >= retries) throw error;
      await wait(700 * 2 ** tries);
    }
  }
}
