import { requireUser } from "@/lib/server/auth";
import { deletePersonData } from "@/lib/server/privacy";
import { fail, ok } from "@/lib/server/http";
import { requireProjectRole } from "@/lib/server/rbac";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const projectId = String(body.projectId || "");
    const distinctId = String(body.distinctId || "");
    await requireProjectRole(user.id, projectId, "Admin");
    await deletePersonData(projectId, distinctId, user.id);
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}
