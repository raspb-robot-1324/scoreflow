import { requireUser, requireWriter } from "@/lib/auth";
import { readBody, route } from "@/lib/http";
import { drawSchema } from "@/lib/schemas";
import { drawTheme, loadDraw } from "@/lib/services/draw";
import { getStore } from "@/lib/store";

/** Teammates' open pages ask this, so they see the draw happen too. */
export const GET = route(async () => {
  const user = await requireUser();
  if (!user.eventId || !user.projectId) return { draw: null };
  const event = await (await getStore()).getEvent(user.eventId);
  return { draw: event && (await loadDraw(event, user.projectId)) };
});

export const POST = route(async (request) => {
  const user = await requireWriter();
  const { again } = await readBody(request, drawSchema);
  return { draw: await drawTheme(user, again) };
});
