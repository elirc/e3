"use client";

import { useEffect, useState, useTransition } from "react";

type Experiment = {
  id: string;
  name: string;
  status: string;
  metricEvent: string;
};

export function ExperimentsPanel({ projectId }: { projectId: string }) {
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [results, setResults] = useState<string>("");
  const [pending, startTransition] = useTransition();

  async function load() {
    const response = await fetch(`/api/experiments?projectId=${projectId}`);
    const result = await response.json();
    setExperiments(result.data);
  }

  useEffect(() => {
    void load();
  }, [projectId]);

  async function create(formData: FormData) {
    startTransition(async () => {
      await fetch("/api/experiments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          projectId,
          name: String(formData.get("name") || ""),
          metricEvent: String(formData.get("metricEvent") || ""),
          status: "running",
          variants: [
            { key: "control", name: "Control", rolloutPercentage: 50 },
            { key: "variant-b", name: "Variant B", rolloutPercentage: 50 },
          ],
        }),
      });
      await load();
    });
  }

  async function fetchResults(experimentId: string) {
    const response = await fetch(`/api/experiments/results?projectId=${projectId}&experimentId=${experimentId}`);
    const result = await response.json();
    setResults(JSON.stringify(result.data, null, 2));
  }

  return (
    <div className="grid grid-2">
      <div className="card">
        <div className="kicker">Experiment Framework</div>
        <h3 style={{ marginTop: 6 }}>Launch a basic A/B test around a conversion metric</h3>
        <form action={create} className="grid" style={{ marginTop: 18 }}>
          <label className="field">
            <span className="label">Experiment name</span>
            <input name="name" defaultValue="Signup CTA test" />
          </label>
          <label className="field">
            <span className="label">Metric event</span>
            <input name="metricEvent" defaultValue="purchase" />
          </label>
          <button className="btn btn-primary" disabled={pending} type="submit">
            {pending ? "Creating..." : "Create experiment"}
          </button>
        </form>
      </div>
      <div className="card">
        <div className="kicker">Results</div>
        <table className="table" style={{ marginTop: 10 }}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
              <th>Metric</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {experiments.map((experiment) => (
              <tr key={experiment.id}>
                <td>{experiment.name}</td>
                <td>{experiment.status}</td>
                <td>{experiment.metricEvent}</td>
                <td>
                  <button className="btn btn-secondary" onClick={() => void fetchResults(experiment.id)} type="button">
                    View results
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {results ? <pre className="mono tiny">{results}</pre> : null}
      </div>
    </div>
  );
}
