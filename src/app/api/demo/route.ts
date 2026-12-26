import { z } from "zod";
import { endSession, startSession } from "@/lib/auth";
import { isDemoEnabled } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { readBody, route } from "@/lib/http";
import { getStore } from "@/lib/store";

const schema = z.object({ userId: z.string().nullable() });

/** Local development only: become a seeded person, or reset the seed data. */
export const POST = route(async (request) => {
  if (!isDemoEnabled()) throw new AppError("FORBIDDEN");
  const { userId } = await readBody(request, schema);
  const store = await getStore();
  if (userId) {
    const user = await store.getUser(userId);
    if (!user) throw new AppError("USER_NOT_FOUND");
    await startSession(user.id);
    return { role: user.role };
  }
  await (store as typeof store & { reset(): Promise<void> }).reset();
  await endSession();
});
