import { NextResponse } from "next/server";
import type { z } from "zod";
import { AppError, isAppError } from "./errors";

/** Best guess at who is calling, for rate limits only. */
export function clientAddress(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown"
  );
}

/** Parses and validates a JSON body. Anything malformed is a 400, not a crash. */
export async function readBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.infer<T>> {
  const json: unknown = await request.json().catch(() => undefined);
  const result = schema.safeParse(json);
  if (!result.success) {
    const field = result.error.issues[0]?.path.join(".");
    throw new AppError("INVALID_INPUT", field ? { field } : undefined);
  }
  return result.data;
}

/**
 * Wraps a route handler: known problems become `{ error: { code } }` with the
 * right status, unknown ones are logged and reported as UNEXPECTED.
 */
export function route<Args extends unknown[]>(
  handler: (request: Request, ...args: Args) => Promise<unknown>,
) {
  return async (request: Request, ...args: Args): Promise<Response> => {
    try {
      const result = await handler(request, ...args);
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (error) {
      const known =
        isAppError(error) ? error : new AppError("UNEXPECTED");
      if (known.status >= 500) {
        const { pathname } = new URL(request.url);
        console.error(`[api] ${request.method} ${pathname}`, error);
      }
      return NextResponse.json(
        { error: { code: known.code, details: known.details } },
        { status: known.status },
      );
    }
  };
}
