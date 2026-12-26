import { requireWriter } from "@/lib/auth";
import { readBody, route } from "@/lib/http";
import { scoreSchema } from "@/lib/schemas";
import { saveScore } from "@/lib/services/judging";

export const PUT = route(async (request) => {
  const user = await requireWriter();
  return saveScore(user, await readBody(request, scoreSchema));
});
