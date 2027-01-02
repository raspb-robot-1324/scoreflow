import { requireOrganizer } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { primaryEvent } from "@/lib/events";
import { readBody, route } from "@/lib/http";
import { adminSchema } from "@/lib/schemas";
import * as organizer from "@/lib/services/organizer";
import { getStore } from "@/lib/store";
import type { EventPhase } from "@/lib/types";

export const POST = route(async (request) => {
  const user = await requireOrganizer();
  const body = await readBody(request, adminSchema);

  if (body.action === "createEvent") {
    return { eventId: (await organizer.createEvent(user, body)).id };
  }
  if (body.action === "switchEvent") {
    return organizer.switchEvent(user, body.eventId);
  }

  const store = await getStore();
  const eventId = user.eventId ?? primaryEvent(await store.listEvents())?.id;
  if (!eventId) throw new AppError("EVENT_NOT_FOUND");

  if ("projectId" in body) {
    const project = await store.getProject(body.projectId);
    if (project?.eventId !== eventId) throw new AppError("PROJECT_NOT_FOUND");
  }

  if ("teamId" in body) {
    const team = await store.getTeam(body.teamId);
    if (team?.eventId !== eventId) throw new AppError("PROJECT_NOT_FOUND");
  }

  switch (body.action) {
    case "updateEvent":
      return organizer.updateEventDetails(eventId, body);
    case "regenerateCodes":
      return organizer.regenerateCodes(eventId);
    case "setPhase":
      return organizer.setPhase(eventId, body.phase as EventPhase, body.endsAt);
    case "setTimer":
      return organizer.setTimer(eventId, body.endsAt);
    case "setRubric":
      return organizer.setRubric(eventId, body.rubric, body);
    case "setThemes":
      return organizer.setThemes(eventId, body.before, body.themes);
    case "releaseThemes":
      return organizer.releaseThemes(eventId, body.released);
    case "clearDraw":
      return organizer.clearDraw(body.teamId);
    case "deleteTeam":
      return organizer.deleteTeam(body.teamId);
    case "assignJudge":
      return organizer.assignJudge(body.judgeId, body.projectId);
    case "unassignJudge":
      return organizer.unassignJudge(body.judgeId, body.projectId);
    case "distributeJudges":
      return organizer.shareOutProjects(eventId, body.perProject);
    case "setBooth":
      return organizer.setBooth(body.projectId, body.booth);
    case "numberBooths":
      return organizer.numberBooths(eventId);
    case "setVeto":
      return organizer.setVeto(body.projectId, body.vetoed, body.reason);
    case "setAiFlag":
      return organizer.setAiFlag(body.projectId, body.flagged, body.note);
    case "deleteProject":
      return organizer.deleteProject(body.projectId);
    case "setRole":
      return organizer.setRole(user, eventId, body.userId, body.role);
    case "removeFromTeam":
      return organizer.removeFromTeam(eventId, body.userId);
    case "resetPassword":
      return organizer.resetPassword(user, eventId, body.userId);
    case "removePerson":
      return organizer.removePerson(user, eventId, body.userId);
    case "createOrganizer":
      return organizer.createOrganizer(user, eventId, body);
  }
});
