import { requireWriter } from "@/lib/auth";
import { readBody, route } from "@/lib/http";
import { limitAttempts } from "@/lib/rate-limit";
import { codeSchema } from "@/lib/schemas";
import { joinTrack } from "@/lib/services/membership";

export const POST = route(async (request) => {
  const user = await requireWriter();
  const { code } = await readBody(request, codeSchema);
  limitAttempts(`join:${user.id}`, 20, 10 * 60_000);
  const joined = await joinTrack(user, code);
  return { role: joined.role };
});
