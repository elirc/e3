import { requireUser } from "@/lib/server/auth";
import { fail, ok } from "@/lib/server/http";
import { requireProjectRole } from "@/lib/server/rbac";
import { readData } from "@/lib/server/store";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    const experimentId = searchParams.get("experimentId");
    if (!projectId || !experimentId) {
      throw new Error("Missing projectId or experimentId.");
    }
    await requireProjectRole(user.id, projectId, "Viewer");

    const data = await readData();
    const experiment = data.experiments.find((entry) => entry.id === experimentId && entry.projectId === projectId);
    if (!experiment) {
      throw new Error("Experiment not found.");
    }

    const assignments = data.experimentAssignments.filter((entry) => entry.experimentId === experiment.id);
    const summary = experiment.variants.map((variant) => {
      const users = assignments.filter((assignment) => assignment.variantKey === variant.key).map((assignment) => assignment.distinctId);
      const conversions = data.events.filter(
        (event) => event.projectId === projectId && event.event === experiment.metricEvent && users.includes(event.distinctId),
      ).length;
      return {
        variant: variant.key,
        assignedUsers: users.length,
        conversions,
        conversionRate: users.length === 0 ? 0 : conversions / users.length,
      };
    });

    return ok(summary);
  } catch (error) {
    return fail(error);
  }
}
