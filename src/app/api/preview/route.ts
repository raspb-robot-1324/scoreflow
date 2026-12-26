import { requireUser, setViewAs } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { readBody, route } from "@/lib/http";
import { previewSchema } from "@/lib/schemas";

/** Lets an organizer see the app as another track does. Read-only. */
export const POST = route(async (request) => {
  const user = await requireUser();
  if (user.trueRole !== "admin") throw new AppError("ORGANIZERS_ONLY");
  const { role } = await readBody(request, previewSchema);
  await setViewAs(role);
});
