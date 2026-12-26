import { requireWriter } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { route } from "@/lib/http";
import { isStaff } from "@/lib/phase-access";
import { limitAttempts } from "@/lib/rate-limit";
import { refreshChecks } from "@/lib/services/projects";

type Context = { params: Promise<{ id: string }> };

export const maxDuration = 60;

export const POST = route(async (_request, { params }: Context) => {
  const user = await requireWriter();
  const { id } = await params;
  if (!isStaff(user)) throw new AppError("FORBIDDEN");
  limitAttempts(`checks:${user.id}`, 20, 5 * 60_000);
  const checks = await refreshChecks(id);
  if (!checks) throw new AppError("PROJECT_NOT_FOUND");
  return { checks };
});
