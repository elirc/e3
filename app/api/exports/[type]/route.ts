import { NextResponse } from "next/server";

import { requireUser } from "@/lib/server/auth";
import { runTrendQuery, toCsv } from "@/lib/server/analytics";
import { fail } from "@/lib/server/http";
import { requireProjectRole } from "@/lib/server/rbac";
import { readData } from "@/lib/server/store";

export async function POST(
  request: Request,
  context: { params: Promise<{ type: string }> },
) {
  try {
    const user = await requireUser();
    const { type } = await context.params;
    const body = await request.json();
    const projectId = String(body.projectId || "");
    await requireProjectRole(user.id, projectId, "Viewer");
    const data = await readData();

    const result =
      body.kind === "trend"
        ? runTrendQuery({
            events: data.events.filter((entry) => entry.projectId === projectId),
            eventName: body.eventName,
            range: { from: body.from, to: body.to },
            granularity: body.granularity || "day",
          })
        : data.events.filter((entry) => entry.projectId === projectId).slice(0, 500);

    if (type === "json") {
      return NextResponse.json({ ok: true, data: result });
    }

    const csv = toCsv(result as Array<Record<string, unknown>>);
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="export-${type}.csv"`,
      },
    });
  } catch (error) {
    return fail(error);
  }
}
