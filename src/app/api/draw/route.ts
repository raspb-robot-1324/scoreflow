import { requireUser, requireWriter } from "@/lib/auth";
import { readBody, route } from "@/lib/http";
import { drawSchema } from "@/lib/schemas";
import { chooseTheme, drawTheme, loadPath } from "@/lib/services/draw";
import { getStore } from "@/lib/store";
import { NO_PATH } from "@/lib/themes";

/** Open team pages ask this, so they follow teammates and organizers. */
export const GET = route(async () => {
  const user = await requireUser();
  if (!user.eventId || !user.projectId) return NO_PATH;
  const event = await (await getStore()).getEvent(user.eventId);
  return event ? loadPath(event, user.projectId) : NO_PATH;
});

export const POST = route(async (request) => {
  const user = await requireWriter();
  const body = await readBody(request, drawSchema);
  return "themeId" in body ? chooseTheme(user, body.themeId) : drawTheme(user, body.again);
});
