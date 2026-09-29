import { z } from "zod";

import { requireUser } from "@/lib/server/auth";
import { fail, ok } from "@/lib/server/http";
import { requireProjectRole } from "@/lib/server/rbac";
import { mutateData, readData } from "@/lib/server/store";

const schema = z.object({
  name: z.string().min(1),
  metricEvent: z.string().min(1),
  status: z.enum(["draft", "running", "paused", "completed"]),
  variants: z.array(
    z.object({
      id: z.string(),
      key: z.string(),
      name: z.string(),
      rolloutPercentage: z.number().min(0).max(100),
    }),
  ),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const data = await readData();
    const experiment = data.experiments.find((entry) => entry.id === id);
    if (!experiment) {
      throw new Error("Experiment not found.");
    }
    await requireProjectRole(user.id, experiment.projectId, "Viewer");
    return ok(experiment);
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = schema.parse(await request.json());
    const data = await readData();
    const experiment = data.experiments.find((entry) => entry.id === id);
    if (!experiment) {
      throw new Error("Experiment not found.");
    }
    await requireProjectRole(user.id, experiment.projectId, "Engineer");

    await mutateData((draft) => {
      const target = draft.experiments.find((entry) => entry.id === id);
      if (target) {
        target.name = body.name;
        target.metricEvent = body.metricEvent;
        target.status = body.status;
        target.variants = body.variants;
      }
    });

    return ok({ updated: true });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const data = await readData();
    const experiment = data.experiments.find((entry) => entry.id === id);
    if (!experiment) {
      throw new Error("Experiment not found.");
    }
    await requireProjectRole(user.id, experiment.projectId, "Engineer");

    await mutateData((draft) => {
      draft.experiments = draft.experiments.filter((entry) => entry.id !== id);
      draft.experimentAssignments = draft.experimentAssignments.filter((entry) => entry.experimentId !== id);
    });

    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}
