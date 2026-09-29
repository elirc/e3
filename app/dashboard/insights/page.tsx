import { InsightsWorkbench } from "@/components/insights-workbench";
import { getSessionUser, getUserContext } from "@/lib/server/auth";

export default async function InsightsPage() {
  const user = await getSessionUser();
  if (!user) {
    return null;
  }
  const context = await getUserContext(user.id);
  const project = context.projects[0];

  return (
    <div className="grid">
      <section className="panel" style={{ padding: 28 }}>
        <div className="pill">Insights</div>
        <h1 style={{ marginBottom: 8 }}>Run trend, funnel, retention, and path analysis on real event data.</h1>
        <p className="subcopy" style={{ marginTop: 0 }}>
          Saved insight storage is in place on the backend, and these interactive queries hit the same analytics endpoints exposed for API use.
        </p>
      </section>
      <InsightsWorkbench projectId={project.id} />
    </div>
  );
}
