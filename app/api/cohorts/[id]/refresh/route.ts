import { requireUser } from "@/lib/server/auth";
import { evaluateCohort } from "@/lib/server/cohorts";
import { fail, ok } from "@/lib/server/http";
import { requireProjectRole } from "@/lib/server/rbac";
import { mutateData, readData } from "@/lib/server/store";

export async function POST(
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
    const memberships = evaluateCohort({
      cohort,
      persons: data.persons.filter((entry) => entry.projectId === cohort.projectId),
      events: data.events.filter((entry) => entry.projectId === cohort.projectId),
    });

    await mutateData((draft) => {
      draft.cohortMembershipCache = draft.cohortMembershipCache.filter((entry) => entry.cohortId !== cohort.id);
      draft.cohortMembershipCache.push(...memberships);
      const entry = draft.cohorts.find((candidate) => candidate.id === cohort.id);
      if (entry) {
        entry.lastEvaluatedAt = new Date().toISOString();
      }
    });

    return ok({ cohortId: cohort.id, memberships: memberships.length });
  } catch (error) {
    return fail(error);
  }
}
