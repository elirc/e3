import { z } from "zod";

import { requireUser } from "@/lib/server/auth";
import { fail, ok } from "@/lib/server/http";
import { id } from "@/lib/server/ids";
import { nowIso } from "@/lib/server/clock";
import { requireProjectRole } from "@/lib/server/rbac";
import { runAlertChecks } from "@/lib/server/alerts";
import { mutateData, readData } from "@/lib/server/store";

const schema = z.object({
  projectId: z.string(),
  name: z.string(),
  type: z.enum(["anomaly", "conversion_drop", "error_rate"]),
  eventName: z.string(),
  threshold: z.number(),
  enabled: z.boolean().default(true),
  provider: z.enum(["email", "webhook"]),
  target: z.string(),
});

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
    return ok(data.alerts.filter((entry) => entry.projectId === projectId));
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = schema.parse(await request.json());
    await requireProjectRole(user.id, input.projectId, "Analyst");

    const alert = {
      id: id(),
      projectId: input.projectId,
      name: input.name,
      type: input.type,
      eventName: input.eventName,
      threshold: input.threshold,
      enabled: input.enabled,
      provider: input.provider,
      target: input.target,
      createdAt: nowIso(),
    };

    await mutateData((data) => {
      data.alerts.push(alert);
    });

    return ok(alert, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const projectId = String(body.projectId || "");
    const alertId = String(body.alertId || "");
    await requireProjectRole(user.id, projectId, "Analyst");

    await mutateData((data) => {
      const alert = data.alerts.find((entry) => entry.id === alertId && entry.projectId === projectId);
      if (alert) {
        alert.enabled = Boolean(body.enabled);
      }
    });

    return ok({ updated: true });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const projectId = String(body.projectId || "");
    await requireProjectRole(user.id, projectId, "Analyst");
    return ok(await runAlertChecks(projectId));
  } catch (error) {
    return fail(error);
  }
}
