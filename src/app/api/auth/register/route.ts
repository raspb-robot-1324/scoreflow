import { startSession } from "@/lib/auth";
import { clientAddress, readBody, route } from "@/lib/http";
import { limitAttempts } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/schemas";
import { register } from "@/lib/services/membership";

export const POST = route(async (request) => {
  const input = await readBody(request, registerSchema);
  limitAttempts(`register:${clientAddress(request)}`, 300, 10 * 60_000);
  const user = await register(input);
  await startSession(user.id);
  return { role: user.role };
});
