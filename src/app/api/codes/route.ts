import { clientAddress, readBody, route } from "@/lib/http";
import { limitAttempts } from "@/lib/rate-limit";
import { codeSchema } from "@/lib/schemas";
import { previewCode } from "@/lib/services/membership";

/** Tells someone what their code is for, before they create an account. */
export const POST = route(async (request) => {
  const { code } = await readBody(request, codeSchema);
  limitAttempts(`codes:${clientAddress(request)}`, 600, 10 * 60_000);
  return previewCode(code);
});
