import { FlagsLab } from "@/components/flags-lab";
import { getSessionUser, getUserContext } from "@/lib/server/auth";

export default async function FeatureFlagsPage() {
  const user = await getSessionUser();
  if (!user) {
    return null;
  }
  const context = await getUserContext(user.id);
  const project = context.projects[0];

  return (
    <div className="grid">
      <section className="panel" style={{ padding: 28 }}>
        <div className="pill">Feature Flags</div>
        <h1 style={{ marginBottom: 8 }}>Ship gradual rollouts and basic rule-targeted evaluations.</h1>
        <p className="subcopy" style={{ marginTop: 0 }}>
          The evaluator uses stable hashing for rollout bucketing and stores evaluation records for reporting.
        </p>
      </section>
      <FlagsLab projectId={project.id} />
    </div>
  );
}
