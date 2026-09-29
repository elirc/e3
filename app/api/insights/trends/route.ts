import { z } from "zod";

import { requireUser } from "@/lib/server/auth";
import { runTrendQuery } from "@/lib/server/analytics";
import { fail, ok } from "@/lib/server/http";
import { requireProjectRole } from "@/lib/server/rbac";
import { readData } from "@/lib/server/store";

const schema = z.object({
  projectId: z.string(),
  eventName: z.string(),
  from: z.string().datetime(),
  to: z.string().datetime(),
  granularity: z.enum(["hour", "day", "week"]).default("day"),
  breakdownBy: z.string().optional(),
  propertyFilters: z
    .array(
      z.object({
        key: z.string(),
        value: z.union([z.string(), z.number(), z.boolean()]),
      }),
    )
    .optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = schema.parse(await request.json());
    await requireProjectRole(user.id, input.projectId, "Analyst");
    const data = await readData();
    const result = runTrendQuery({
      events: data.events.filter((entry) => entry.projectId === input.projectId),
      eventName: input.eventName,
      range: { from: input.from, to: input.to },
      granularity: input.granularity,
      propertyFilters: input.propertyFilters,
      breakdownBy: input.breakdownBy,
    });
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
