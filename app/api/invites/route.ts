import { z } from "zod";

import { requireUser } from "@/lib/server/auth";
import { fail, ok } from "@/lib/server/http";
import { id, token } from "@/lib/server/ids";
import { nowIso } from "@/lib/server/clock";
import { mutateData } from "@/lib/server/store";
import { requireProjectRole } from "@/lib/server/rbac";

const schema = z.object({
  projectId: z.string().min(1),
  email: z.string().email(),
  role: z.enum(["Admin", "Analyst", "Engineer", "Viewer"]),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = schema.parse(await request.json());
    const { project } = await requireProjectRole(user.id, input.projectId, "Admin");

    const invite = {
      id: id(),
      organizationId: project.organizationId,
      email: input.email.toLowerCase(),
      role: input.role,
      invitedByUserId: user.id,
      token: token("invite"),
      createdAt: nowIso(),
    };

    await mutateData((data) => {
      data.invites.push(invite);
    });

    return ok(invite);
  } catch (error) {
    return fail(error);
  }
}
