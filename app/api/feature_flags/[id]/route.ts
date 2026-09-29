import { z } from "zod";

import { requireUser } from "@/lib/server/auth";
import { fail, ok } from "@/lib/server/http";
import { requireProjectRole } from "@/lib/server/rbac";
import { mutateData, readData } from "@/lib/server/store";

const schema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  active: z.boolean(),
  filters: z.array(
    z.object({
      id: z.string(),
      propertyKey: z.string().optional(),
      propertyValue: z.union([z.string(), z.number(), z.boolean()]).optional(),
      rolloutPercentage: z.number().min(0).max(100).optional(),
      variantKey: z.string().optional(),
    }),
  ),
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
    const flag = data.featureFlags.find((entry) => entry.id === id);
    if (!flag) {
      throw new Error("Feature flag not found.");
    }
    await requireProjectRole(user.id, flag.projectId, "Viewer");
    return ok(flag);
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
    const flag = data.featureFlags.find((entry) => entry.id === id);
    if (!flag) {
      throw new Error("Feature flag not found.");
    }
    await requireProjectRole(user.id, flag.projectId, "Engineer");

    await mutateData((draft) => {
      const target = draft.featureFlags.find((entry) => entry.id === id);
      if (target) {
        target.name = body.name;
        target.description = body.description;
        target.active = body.active;
        target.filters = body.filters;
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
    const flag = data.featureFlags.find((entry) => entry.id === id);
    if (!flag) {
      throw new Error("Feature flag not found.");
    }
    await requireProjectRole(user.id, flag.projectId, "Engineer");

    await mutateData((draft) => {
      draft.featureFlags = draft.featureFlags.filter((entry) => entry.id !== id);
      draft.featureFlagEvaluations = draft.featureFlagEvaluations.filter((entry) => entry.featureFlagId !== id);
    });

    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}
