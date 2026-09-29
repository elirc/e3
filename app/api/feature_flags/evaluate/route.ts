import { requireUser } from "@/lib/server/auth";
import { evaluateFlag } from "@/lib/server/feature-flags";
import { fail, ok } from "@/lib/server/http";
import { id } from "@/lib/server/ids";
import { nowIso } from "@/lib/server/clock";
import { requireProjectRole } from "@/lib/server/rbac";
import { mutateData, readData } from "@/lib/server/store";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    const key = searchParams.get("key");
    const distinctId = searchParams.get("user_id");
    if (!projectId || !key || !distinctId) {
      throw new Error("Missing projectId, key, or user_id.");
    }

    await requireProjectRole(user.id, projectId, "Viewer");
    const data = await readData();
    const flag = data.featureFlags.find((entry) => entry.projectId === projectId && entry.key === key);
    if (!flag) {
      return ok({ enabled: false, variant: "control", reason: "not_found" });
    }

    const person = data.persons.find(
      (entry) => entry.projectId === projectId && entry.identifiers.includes(distinctId),
    );
    const evaluation = evaluateFlag({ flag, distinctId, person });
    await mutateData((draft) => {
      draft.featureFlagEvaluations.push({
        id: id(),
        featureFlagId: flag.id,
        projectId,
        distinctId,
        variantKey: evaluation.variant,
        evaluatedAt: nowIso(),
      });
    });

    return ok(evaluation);
  } catch (error) {
    return fail(error);
  }
}
