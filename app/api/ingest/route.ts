import { ApiError } from "@/lib/server/errors";
import { getProjectByToken } from "@/lib/server/bootstrap";
import { fail, ok } from "@/lib/server/http";
import { enqueueEvents, parseIngestPayload } from "@/lib/server/ingest";
import { enforceProjectRateLimit } from "@/lib/server/rate-limit";

export async function POST(request: Request) {
  try {
    const contentLength = Number(request.headers.get("content-length") || "0");
    if (contentLength > 1024 * 1024) {
      throw new ApiError(413, "payload_too_large", "Payload exceeds the 1MB limit.");
    }

    const body = await request.json();
    const events = parseIngestPayload(body);
    const tokenFromHeader = request.headers.get("x-project-token");
    const tokenFromBody = events[0]?.project_token;
    const projectToken = tokenFromHeader || tokenFromBody;
    if (!projectToken) {
      throw new ApiError(400, "missing_project_token", "Provide x-project-token or project_token.");
    }

    const project = await getProjectByToken(projectToken);
    enforceProjectRateLimit(project.id, events.length);
    const rawEvents = await enqueueEvents(
      project.id,
      events.map((event) => ({
        ...event,
        project_token: project.token,
      })),
    );

    return ok(
      {
        accepted: rawEvents.length,
        queued: rawEvents.map((entry) => entry.id),
      },
      { status: 202 },
    );
  } catch (error) {
    return fail(error);
  }
}
