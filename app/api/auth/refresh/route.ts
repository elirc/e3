import { createSession, requireUser, setSessionCookie, signSession } from "@/lib/server/auth";
import { fail, ok } from "@/lib/server/http";

export async function POST() {
  try {
    const user = await requireUser();
    const session = await createSession(user.id);
    await setSessionCookie(await signSession(session));
    return ok({ refreshed: true });
  } catch (error) {
    return fail(error);
  }
}
