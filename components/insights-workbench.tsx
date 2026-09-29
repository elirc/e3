"use client";

import { useState, useTransition } from "react";

import { ChartCard } from "@/components/chart-card";

type QueryKind = "trend" | "funnel" | "retention" | "paths";

export function InsightsWorkbench({ projectId }: { projectId: string }) {
  const [kind, setKind] = useState<QueryKind>("trend");
  const [result, setResult] = useState<unknown>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function mapRows() {
    if (kind === "trend" && Array.isArray(result)) {
      return result.map((row: Record<string, unknown>) => ({
        label: String(row.label),
        value: Number(row.count),
        detail: String(row.breakdown || ""),
      }));
    }

    if (kind === "funnel" && Array.isArray(result)) {
      return result.map((row: Record<string, unknown>) => ({
        label: String(row.step),
        value: Number(row.users),
      }));
    }

    if (kind === "paths" && Array.isArray(result)) {
      return result.map((row: Record<string, unknown>) => ({
        label: String(row.path),
        value: Number(row.count),
      }));
    }

    if (kind === "retention" && result && typeof result === "object") {
      const days = (result as { days?: Array<Record<string, unknown>> }).days || [];
      return days.map((row) => ({
        label: `D${String(row.day)}`,
        value: Number(row.retainedUsers),
      }));
    }

    return [];
  }

  async function handleQuery(formData: FormData) {
    setError(null);

    const from = new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString();
    const to = new Date().toISOString();
    const payload =
      kind === "trend"
        ? {
            projectId,
            eventName: String(formData.get("primary") || "pageview"),
            from,
            to,
            granularity: "day",
          }
        : kind === "funnel"
          ? {
              projectId,
              steps: String(formData.get("primary") || "signup").split(",").map((item) => item.trim()),
              from,
              to,
              conversionWindowDays: 7,
            }
          : kind === "retention"
            ? {
                projectId,
                startEvent: String(formData.get("primary") || "signup"),
                returnEvent: String(formData.get("secondary") || "active_session"),
                from,
                to,
                days: [1, 3, 7, 14],
              }
            : {
                projectId,
                startEvent: String(formData.get("primary") || "pageview"),
                from,
                to,
                depth: 3,
              };

    startTransition(async () => {
      const response = await fetch(`/api/insights/${kind === "trend" ? "trends" : kind}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await response.json();
      if (!response.ok || !json.ok) {
        setError(json.error?.message || "Query failed.");
        return;
      }

      setResult(json.data);
    });
  }

  const rows = mapRows();

  return (
    <div className="grid grid-2">
      <div className="card">
        <div className="kicker">Query Engine</div>
        <h3 style={{ marginTop: 6 }}>Explore trends, funnels, retention, and paths</h3>
        <form action={handleQuery} className="grid" style={{ marginTop: 18 }}>
          <label className="field">
            <span className="label">Insight type</span>
            <select value={kind} onChange={(event) => setKind(event.target.value as QueryKind)}>
              <option value="trend">Trend</option>
              <option value="funnel">Funnel</option>
              <option value="retention">Retention</option>
              <option value="paths">Paths</option>
            </select>
          </label>
          <label className="field">
            <span className="label">
              {kind === "funnel" ? "Comma-separated steps" : kind === "retention" ? "Start event" : "Primary event"}
            </span>
            <input
              name="primary"
              placeholder={kind === "funnel" ? "signup,add_to_cart,purchase" : "pageview"}
              defaultValue={kind === "funnel" ? "signup,add_to_cart,purchase" : "pageview"}
            />
          </label>
          {kind === "retention" ? (
            <label className="field">
              <span className="label">Return event</span>
              <input name="secondary" defaultValue="active_session" />
            </label>
          ) : null}
          {error ? <div style={{ color: "var(--danger)" }}>{error}</div> : null}
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? "Running query..." : "Run insight"}
          </button>
        </form>
      </div>
      {rows.length ? (
        <ChartCard title={`${kind[0].toUpperCase()}${kind.slice(1)} Output`} rows={rows} />
      ) : (
        <div className="card">
          <div className="kicker">Ready</div>
          <h3 style={{ marginTop: 6 }}>Run an insight to generate chart output.</h3>
          <p className="subcopy" style={{ marginBottom: 0 }}>
            Results here are pulled from the same analytics endpoints exposed to API consumers.
          </p>
        </div>
      )}
    </div>
  );
}
