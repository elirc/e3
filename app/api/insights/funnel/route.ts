import { z } from "zod";

import { requireUser } from "@/lib/server/auth";
import { runFunnelQuery } from "@/lib/server/analytics";
import { fail, ok } from "@/lib/server/http";
import { requireProjectRole } from "@/lib/server/rbac";
import { readData } from "@/lib/server/store";

const schema = z.object({
  projectId: z.string(),
  steps: z.array(z.string()).min(2),
  from: z.string().datetime(),
  to: z.string().datetime(),
  conversionWindowDays: z.number().int().positive().default(7),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = schema.parse(await request.json());
    await requireProjectRole(user.id, input.projectId, "Analyst");
    const data = await readData();
    const result = runFunnelQuery({
      events: data.events.filter((entry) => entry.projectId === input.projectId),
      steps: input.steps,
      range: { from: input.from, to: input.to },
      conversionWindowDays: input.conversionWindowDays,
    });
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
