import { z } from "zod";

import { requireUser } from "@/lib/server/auth";
import { fail, ok } from "@/lib/server/http";
import { id } from "@/lib/server/ids";
import { nowIso } from "@/lib/server/clock";
import { requireProjectRole } from "@/lib/server/rbac";
import { mutateData, readData } from "@/lib/server/store";

const schema = z.object({
  projectId: z.string(),
  key: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  active: z.boolean().default(true),
  filters: z
    .array(
      z.object({
        id: z.string().optional(),
        propertyKey: z.string().optional(),
        propertyValue: z.union([z.string(), z.number(), z.boolean()]).optional(),
        rolloutPercentage: z.number().min(0).max(100).optional(),
        variantKey: z.string().optional(),
      }),
    )
    .default([]),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        key: z.string(),
        name: z.string(),
        rolloutPercentage: z.number().min(0).max(100),
      }),
    )
    .default([]),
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
    return ok(data.featureFlags.filter((entry) => entry.projectId === projectId));
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = schema.parse(await request.json());
    await requireProjectRole(user.id, input.projectId, "Engineer");

    const featureFlag = {
      id: id(),
      projectId: input.projectId,
      key: input.key,
      name: input.name,
      description: input.description,
      active: input.active,
      filters: input.filters.map((filter) => ({ ...filter, id: filter.id || id() })),
      variants: input.variants.map((variant) => ({ ...variant, id: variant.id || id() })),
      createdAt: nowIso(),
    };

    await mutateData((data) => {
      data.featureFlags.push(featureFlag);
    });

    return ok(featureFlag, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
