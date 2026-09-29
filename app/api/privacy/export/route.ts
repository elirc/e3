import { requireUser } from "@/lib/server/auth";
import { exportPersonData } from "@/lib/server/privacy";
import { fail, ok } from "@/lib/server/http";
import { requireProjectRole } from "@/lib/server/rbac";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    const distinctId = searchParams.get("distinctId");
    if (!projectId || !distinctId) {
      throw new Error("Missing projectId or distinctId.");
    }

    await requireProjectRole(user.id, projectId, "Admin");
    return ok(await exportPersonData(projectId, distinctId));
  } catch (error) {
    return fail(error);
  }
}
