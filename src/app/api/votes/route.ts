import { requireWriter } from "@/lib/auth";
import { readBody, route } from "@/lib/http";
import { ballotSchema } from "@/lib/schemas";
import { castBallot } from "@/lib/services/voting";

export const PUT = route(async (request) => {
  const user = await requireWriter();
  const { projectIds } = await readBody(request, ballotSchema);
  const ballot = await castBallot(user, projectIds);
  return { projectIds: ballot.projectIds, submittedAt: ballot.submittedAt };
});
