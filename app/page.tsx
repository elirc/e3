import Link from "next/link";
import { redirect } from "next/navigation";

import { getSessionUser } from "@/lib/server/auth";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <main className="page-shell" style={{ padding: "28px 0 64px" }}>
      <section className="panel hero-panel">
        <div className="pill">PostHog-Style Analytics Platform</div>
        <h1 className="headline">Ship product analytics, feature flags, cohorts, and privacy workflows from one control plane.</h1>
        <p className="subcopy">
          Signal Desk is a Next.js + TypeScript MVP built around async event ingestion, person identity resolution,
          trends/funnels/retention/paths, cohort targeting, flag evaluation, experiments, alerts, and delete/export flows.
        </p>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 24 }}>
          <Link className="btn btn-primary" href="/register">
            Create Workspace
          </Link>
          <Link className="btn btn-secondary" href="/login">
            Sign In
          </Link>
        </div>
      </section>
      <section className="grid grid-3">
        <div className="card">
          <div className="kicker">Ingestion</div>
          <h3>Durable raw events + async processing</h3>
          <p className="subcopy">`POST /ingest` accepts single or batched events, rate-limits per project, dedupes by `event_id`, and processes off the request path.</p>
        </div>
        <div className="card">
          <div className="kicker">Analytics</div>
          <h3>Trends, funnels, retention, paths</h3>
          <p className="subcopy">Analysts can run insight queries from the dashboard or API and export results as CSV or PNG chart snapshots.</p>
        </div>
        <div className="card">
          <div className="kicker">Control Layer</div>
          <h3>Flags, experiments, alerts, privacy</h3>
          <p className="subcopy">Launch controlled rollouts, inspect experiments, fire health alerts, and fulfill GDPR/CCPA-style export/delete requests.</p>
        </div>
      </section>
    </main>
  );
}
