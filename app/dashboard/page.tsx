import { AlertsPanel } from "@/components/alerts-panel";
import { getSessionUser, getUserContext } from "@/lib/server/auth";
import { getProjectSnapshot } from "@/lib/server/dashboard";

export default async function DashboardHomePage() {
  const user = await getSessionUser();
  if (!user) {
    return null;
  }
  const context = await getUserContext(user.id);
  const project = context.projects[0];
  const snapshot = await getProjectSnapshot(project.id);

  return (
    <div className="grid">
      <section className="panel" style={{ padding: 28 }}>
        <div className="pill">Overview</div>
        <h1 style={{ marginBottom: 8 }}>Monitor the product signal loop.</h1>
        <p className="subcopy" style={{ marginTop: 0 }}>
          The current MVP gives you ingestion, chart queries, cohorts, flags, experiments, alerts, and privacy controls in one protected dashboard.
        </p>
      </section>
      <section className="grid grid-3">
        <div className="card">
          <div className="kicker">Events</div>
          <h2 style={{ marginBottom: 0 }}>{snapshot.stats.events}</h2>
          <div className="muted tiny">Processed events</div>
        </div>
        <div className="card">
          <div className="kicker">People</div>
          <h2 style={{ marginBottom: 0 }}>{snapshot.stats.persons}</h2>
          <div className="muted tiny">Resolved person profiles</div>
        </div>
        <div className="card">
          <div className="kicker">Config</div>
          <h2 style={{ marginBottom: 0 }}>{snapshot.stats.flags + snapshot.stats.cohorts + snapshot.stats.alerts}</h2>
          <div className="muted tiny">Flags, cohorts, and alerts</div>
        </div>
      </section>
      <section className="grid grid-2">
        <div className="card">
          <div className="kicker">Recent Events</div>
          <table className="table" style={{ marginTop: 10 }}>
            <thead>
              <tr>
                <th>Event</th>
                <th>User</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.recentEvents.map((event) => (
                <tr key={event.id}>
                  <td>{event.event}</td>
                  <td className="mono tiny">{event.distinctId}</td>
                  <td>{new Date(event.timestamp).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="kicker">Tracking Setup</div>
          <p className="subcopy">Use this tracking token in your web or mobile SDK integration.</p>
          <pre className="mono tiny">{JSON.stringify({ projectToken: snapshot.project?.token, ingestPath: "/api/ingest" }, null, 2)}</pre>
          <pre className="mono tiny">
            {`fetch("/api/ingest", {
  method: "POST",
  headers: { "content-type": "application/json", "x-project-token": "${snapshot.project?.token}" },
  body: JSON.stringify({
    event: "pageview",
    distinct_id: "user_123",
    timestamp: new Date().toISOString(),
    properties: { browser: "Chrome", plan: "pro" }
  })
});`}
          </pre>
        </div>
      </section>
      <AlertsPanel projectId={project.id} />
    </div>
  );
}
