import { requireWriter } from "@/lib/auth";
import { readBody, route } from "@/lib/http";
import { prizeSchema } from "@/lib/schemas";
import { pickPrize } from "@/lib/services/prize";

export const PUT = route(async (request) => {
  const user = await requireWriter();
  const { projectId } = await readBody(request, prizeSchema);
  const pick = await pickPrize(user, projectId);
  return { projectId: pick.projectId, pickedAt: pick.pickedAt };
});
