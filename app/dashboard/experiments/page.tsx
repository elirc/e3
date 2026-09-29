import { ExperimentsPanel } from "@/components/experiments-panel";
import { getSessionUser, getUserContext } from "@/lib/server/auth";

export default async function ExperimentsPage() {
  const user = await getSessionUser();
  if (!user) {
    return null;
  }
  const context = await getUserContext(user.id);
  const project = context.projects[0];

  return (
    <div className="grid">
      <section className="panel" style={{ padding: 28 }}>
        <div className="pill">Experiments</div>
        <h1 style={{ marginBottom: 8 }}>Track A/B variants and tie outcomes back to product metrics.</h1>
        <p className="subcopy" style={{ marginTop: 0 }}>
          This MVP includes experiment CRUD and result summaries. Assignment plumbing is ready to extend alongside flag exposure flows.
        </p>
      </section>
      <ExperimentsPanel projectId={project.id} />
    </div>
  );
}
