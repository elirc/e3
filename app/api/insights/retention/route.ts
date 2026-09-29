import { z } from "zod";

import { requireUser } from "@/lib/server/auth";
import { runRetentionQuery } from "@/lib/server/analytics";
import { fail, ok } from "@/lib/server/http";
import { requireProjectRole } from "@/lib/server/rbac";
import { readData } from "@/lib/server/store";

const schema = z.object({
  projectId: z.string(),
  startEvent: z.string(),
  returnEvent: z.string(),
  from: z.string().datetime(),
  to: z.string().datetime(),
  days: z.array(z.number().int().nonnegative()).min(1),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = schema.parse(await request.json());
    await requireProjectRole(user.id, input.projectId, "Analyst");
    const data = await readData();
    const result = runRetentionQuery({
      events: data.events.filter((entry) => entry.projectId === input.projectId),
      startEvent: input.startEvent,
      returnEvent: input.returnEvent,
      range: { from: input.from, to: input.to },
      days: input.days,
    });
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
