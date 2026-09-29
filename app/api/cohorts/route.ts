import { z } from "zod";

import { requireUser } from "@/lib/server/auth";
import { evaluateCohort } from "@/lib/server/cohorts";
import { fail, ok } from "@/lib/server/http";
import { id } from "@/lib/server/ids";
import { nowIso } from "@/lib/server/clock";
import { requireProjectRole } from "@/lib/server/rbac";
import { mutateData, readData } from "@/lib/server/store";

const createSchema = z.object({
  projectId: z.string(),
  name: z.string().min(1),
  rules: z.array(
    z.object({
      id: z.string().optional(),
      type: z.enum(["event", "person_property"]),
      eventName: z.string().optional(),
      propertyKey: z.string().optional(),
      propertyValue: z.union([z.string(), z.number(), z.boolean()]).optional(),
      withinDays: z.number().int().positive().optional(),
    }),
  ),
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
    return ok({
      cohorts: data.cohorts.filter((entry) => entry.projectId === projectId),
      memberships: data.cohortMembershipCache.filter((entry) => entry.projectId === projectId),
    });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = createSchema.parse(await request.json());
    await requireProjectRole(user.id, input.projectId, "Analyst");

    const cohort = {
      id: id(),
      projectId: input.projectId,
      name: input.name,
      rules: input.rules.map((rule) => ({ ...rule, id: rule.id || id() })),
      createdAt: nowIso(),
    };

    await mutateData((data) => {
      data.cohorts.push(cohort);
      const memberships = evaluateCohort({
        cohort,
        persons: data.persons.filter((entry) => entry.projectId === input.projectId),
        events: data.events.filter((entry) => entry.projectId === input.projectId),
      });
      data.cohortMembershipCache.push(...memberships);
    });

    return ok(cohort, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
