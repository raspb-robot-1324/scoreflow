import { startSession } from "@/lib/auth";
import { clientAddress, readBody, route } from "@/lib/http";
import { limitAttempts } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/schemas";
import { joinTrack } from "@/lib/services/membership";
import { AppError } from "@/lib/errors";
import { getStore } from "@/lib/store";

const FIVE_MINUTES = 5 * 60_000;

export const POST = route(async (request) => {
  const { email, password, code } = await readBody(request, loginSchema);
  // Per account and per address: the address limit is generous because the
  // whole event shares one school network.
  limitAttempts(`login:${email}`, 10, FIVE_MINUTES);
  limitAttempts(`login-from:${clientAddress(request)}`, 300, FIVE_MINUTES);

  const store = await getStore();
  const user = await store.getUser(await store.verifyPassword(email, password));
  if (!user) throw new AppError("USER_NOT_FOUND");
  await startSession(user.id);

  // Being in another track already is fine here: just sign them in as they are.
  const joined = code ? await joinTrack(user, code).catch(() => user) : user;
  return { role: joined.role };
});
