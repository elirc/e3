import { EventsExplorer } from "@/components/events-explorer";
import { getSessionUser, getUserContext } from "@/lib/server/auth";

export default async function EventsPage() {
  const user = await getSessionUser();
  if (!user) {
    return null;
  }
  const context = await getUserContext(user.id);
  const project = context.projects[0];

  return (
    <div className="grid">
      <section className="panel" style={{ padding: 28 }}>
        <div className="pill">Events Explorer</div>
        <h1 style={{ marginBottom: 8 }}>Inspect live event traffic and user identifiers.</h1>
        <p className="subcopy" style={{ marginTop: 0 }}>
          This table is backed by the processed event index and supports filtering by event name and distinct ID.
        </p>
      </section>
      <EventsExplorer projectId={project.id} />
    </div>
  );
}
