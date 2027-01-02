import { requireWriter } from "@/lib/auth";
import { readBody, route } from "@/lib/http";
import { limitAttempts } from "@/lib/rate-limit";
import { teamSchema } from "@/lib/schemas";
import { createProject, createTeam, deleteTeamProject, joinTeam, leaveTeam } from "@/lib/services/membership";

export const POST = route(async (request) => {
  const user = await requireWriter();
  const body = await readBody(request, teamSchema);
  switch (body.action) {
    case "create":
      return { projectId: (await createTeam(user, body.name)).id };
    case "project":
      return { projectId: (await createProject(user, body.name)).id };
    case "join":
      limitAttempts(`team:${user.id}`, 20, 10 * 60_000);
      return { projectId: (await joinTeam(user, body.code)).id };
    case "leave":
      return leaveTeam(user, body.alone);
    case "delete":
      return deleteTeamProject(user, body.projectId, body.teamSize);
  }
});
