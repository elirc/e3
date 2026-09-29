import { CohortBuilder } from "@/components/cohort-builder";
import { getSessionUser, getUserContext } from "@/lib/server/auth";

export default async function CohortsPage() {
  const user = await getSessionUser();
  if (!user) {
    return null;
  }
  const context = await getUserContext(user.id);
  const project = context.projects[0];

  return (
    <div className="grid">
      <section className="panel" style={{ padding: 28 }}>
        <div className="pill">Cohorts</div>
        <h1 style={{ marginBottom: 8 }}>Define reusable user segments from events and user traits.</h1>
        <p className="subcopy" style={{ marginTop: 0 }}>
          Cohorts refresh automatically on ingest and can also be recalculated manually from the dashboard.
        </p>
      </section>
      <CohortBuilder projectId={project.id} />
    </div>
  );
}
