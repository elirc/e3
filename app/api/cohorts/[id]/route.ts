import { z } from "zod";

import { requireUser } from "@/lib/server/auth";
import { fail, ok } from "@/lib/server/http";
import { requireProjectRole } from "@/lib/server/rbac";
import { mutateData, readData } from "@/lib/server/store";

const schema = z.object({
  name: z.string().min(1),
  rules: z.array(
    z.object({
      id: z.string(),
      type: z.enum(["event", "person_property"]),
      eventName: z.string().optional(),
      propertyKey: z.string().optional(),
      propertyValue: z.union([z.string(), z.number(), z.boolean()]).optional(),
      withinDays: z.number().int().positive().optional(),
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
    const cohort = data.cohorts.find((entry) => entry.id === id);
    if (!cohort) {
      throw new Error("Cohort not found.");
    }
    await requireProjectRole(user.id, cohort.projectId, "Viewer");
    return ok(cohort);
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
    const cohort = data.cohorts.find((entry) => entry.id === id);
    if (!cohort) {
      throw new Error("Cohort not found.");
    }
    await requireProjectRole(user.id, cohort.projectId, "Analyst");

    await mutateData((draft) => {
      const target = draft.cohorts.find((entry) => entry.id === id);
      if (target) {
        target.name = body.name;
        target.rules = body.rules;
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
    const cohort = data.cohorts.find((entry) => entry.id === id);
    if (!cohort) {
      throw new Error("Cohort not found.");
    }
    await requireProjectRole(user.id, cohort.projectId, "Analyst");

    await mutateData((draft) => {
      draft.cohorts = draft.cohorts.filter((entry) => entry.id !== id);
      draft.cohortMembershipCache = draft.cohortMembershipCache.filter((entry) => entry.cohortId !== id);
    });

    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}
