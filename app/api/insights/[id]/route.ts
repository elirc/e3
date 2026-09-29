import { requireUser } from "@/lib/server/auth";
import { fail, ok } from "@/lib/server/http";
import { requireProjectRole } from "@/lib/server/rbac";
import { readData } from "@/lib/server/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const data = await readData();
    const insight = data.insights.find((entry) => entry.id === id);
    if (!insight) {
      return ok(null, { status: 404 });
    }
    await requireProjectRole(user.id, insight.projectId, "Viewer");
    return ok(insight);
  } catch (error) {
    return fail(error);
  }
}
