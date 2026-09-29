import { z } from "zod";

import { createSession, setSessionCookie, signSession, verifyPassword } from "@/lib/server/auth";
import { fail, ok } from "@/lib/server/http";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export async function POST(request: Request) {
  try {
    const input = schema.parse(await request.json());
    const user = await verifyPassword(input.email, input.password);
    const session = await createSession(user.id);
    await setSessionCookie(await signSession(session));
    return ok({ user });
  } catch (error) {
    return fail(error);
  }
}
