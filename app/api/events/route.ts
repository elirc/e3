import { requireUser } from "@/lib/server/auth";
import { paginateEvents } from "@/lib/server/analytics";
import { fail, ok } from "@/lib/server/http";
import { requireProjectRole } from "@/lib/server/rbac";
import { readData } from "@/lib/server/store";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    if (!projectId) {
      throw new Error("Missing projectId.");
    }
    await requireProjectRole(user.id, projectId, "Viewer");
    const data = await readData();

    return ok(
      paginateEvents({
        events: data.events.filter((entry) => entry.projectId === projectId),
        eventName: searchParams.get("event") || undefined,
        distinctId: searchParams.get("distinctId") || undefined,
        cursor: searchParams.get("cursor") ? Number(searchParams.get("cursor")) : undefined,
        limit: searchParams.get("limit") ? Number(searchParams.get("limit")) : undefined,
      }),
    );
  } catch (error) {
    return fail(error);
  }
}
