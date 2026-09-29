import { z } from "zod";

import { createOrganizationAndProject } from "@/lib/server/bootstrap";
import { createSession, createUser, setSessionCookie, signSession } from "@/lib/server/auth";
import { fail, ok } from "@/lib/server/http";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  organizationName: z.string().min(1),
  projectName: z.string().min(1),
  timezone: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const input = schema.parse(await request.json());
    const user = await createUser({
      email: input.email,
      password: input.password,
      name: input.name,
    });
    const bootstrap = await createOrganizationAndProject({
      ownerUserId: user.id,
      organizationName: input.organizationName,
      projectName: input.projectName,
      timezone: input.timezone,
    });
    const session = await createSession(user.id);
    const jwt = await signSession(session);
    await setSessionCookie(jwt);

    return ok({
      user,
      organization: bootstrap.organization,
      project: bootstrap.project,
      tokens: bootstrap.tokens,
    });
  } catch (error) {
    return fail(error);
  }
}
