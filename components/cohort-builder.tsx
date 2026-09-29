"use client";

import { useEffect, useState, useTransition } from "react";

type Cohort = {
  id: string;
  name: string;
  lastEvaluatedAt?: string;
};

export function CohortBuilder({ projectId }: { projectId: string }) {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [pending, startTransition] = useTransition();

  async function load() {
    const response = await fetch(`/api/cohorts?projectId=${projectId}`);
    const result = await response.json();
    setCohorts(result.data.cohorts);
  }

  useEffect(() => {
    void load();
  }, [projectId]);

  async function create(formData: FormData) {
    startTransition(async () => {
      await fetch("/api/cohorts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          projectId,
          name: String(formData.get("name") || ""),
          rules: [
            {
              type: formData.get("ruleType"),
              eventName: formData.get("ruleType") === "event" ? String(formData.get("eventName") || "") : undefined,
              propertyKey: formData.get("ruleType") === "person_property" ? String(formData.get("propertyKey") || "") : undefined,
              propertyValue:
                formData.get("ruleType") === "person_property" ? String(formData.get("propertyValue") || "") : undefined,
              withinDays: formData.get("ruleType") === "event" ? 30 : undefined,
            },
          ],
        }),
      });
      await load();
    });
  }

  async function refresh(id: string) {
    await fetch(`/api/cohorts/${id}/refresh`, { method: "POST" });
    await load();
  }

  return (
    <div className="grid grid-2">
      <div className="card">
        <div className="kicker">Cohort Builder</div>
        <h3 style={{ marginTop: 6 }}>Define cohorts from events or person properties</h3>
        <form action={create} className="grid" style={{ marginTop: 18 }}>
          <label className="field">
            <span className="label">Name</span>
            <input name="name" defaultValue="Engaged signups" />
          </label>
          <label className="field">
            <span className="label">Rule type</span>
            <select name="ruleType" defaultValue="event">
              <option value="event">Event based</option>
              <option value="person_property">Person property based</option>
            </select>
          </label>
          <label className="field">
            <span className="label">Event name</span>
            <input name="eventName" defaultValue="signup" />
          </label>
          <label className="field">
            <span className="label">Property key</span>
            <input name="propertyKey" defaultValue="plan" />
          </label>
          <label className="field">
            <span className="label">Property value</span>
            <input name="propertyValue" defaultValue="pro" />
          </label>
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? "Saving..." : "Create cohort"}
          </button>
        </form>
      </div>
      <div className="card">
        <div className="kicker">Active Cohorts</div>
        <table className="table" style={{ marginTop: 10 }}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Last Evaluated</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {cohorts.map((cohort) => (
              <tr key={cohort.id}>
                <td>{cohort.name}</td>
                <td>{cohort.lastEvaluatedAt ? new Date(cohort.lastEvaluatedAt).toLocaleString() : "Pending"}</td>
                <td>
                  <button className="btn btn-secondary" onClick={() => void refresh(cohort.id)} type="button">
                    Refresh
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
