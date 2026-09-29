"use client";

import { useEffect, useState, useTransition } from "react";

type Alert = {
  id: string;
  name: string;
  type: string;
  eventName: string;
  threshold: number;
  enabled: boolean;
};

export function AlertsPanel({ projectId }: { projectId: string }) {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [deliveries, setDeliveries] = useState<string>("");
  const [pending, startTransition] = useTransition();

  async function load() {
    const response = await fetch(`/api/alerts?projectId=${projectId}`);
    const result = await response.json();
    setAlerts(result.data);
  }

  useEffect(() => {
    void load();
  }, [projectId]);

  async function create(formData: FormData) {
    startTransition(async () => {
      await fetch("/api/alerts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          projectId,
          name: String(formData.get("name") || ""),
          type: "anomaly",
          eventName: String(formData.get("eventName") || ""),
          threshold: Number(formData.get("threshold") || 1),
          provider: "webhook",
          target: "https://example.com/hooks/demo",
        }),
      });
      await load();
    });
  }

  async function runChecks() {
    const response = await fetch("/api/alerts", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ projectId }),
    });
    const result = await response.json();
    setDeliveries(JSON.stringify(result.data, null, 2));
  }

  return (
    <div className="grid grid-2">
      <div className="card">
        <div className="kicker">Alerts</div>
        <h3 style={{ marginTop: 6 }}>Fire anomaly or error-rate alerts to email/webhook targets</h3>
        <form action={create} className="grid" style={{ marginTop: 18 }}>
          <label className="field">
            <span className="label">Alert name</span>
            <input name="name" defaultValue="Checkout volume spike" />
          </label>
          <label className="field">
            <span className="label">Event</span>
            <input name="eventName" defaultValue="purchase" />
          </label>
          <label className="field">
            <span className="label">Threshold</span>
            <input name="threshold" type="number" defaultValue={1} />
          </label>
          <button className="btn btn-primary" disabled={pending} type="submit">
            {pending ? "Creating..." : "Create alert"}
          </button>
        </form>
      </div>
      <div className="card">
        <div className="kicker">Health Checks</div>
        <button className="btn btn-secondary" type="button" onClick={() => void runChecks()}>
          Run alert checks
        </button>
        {deliveries ? <pre className="mono tiny">{deliveries}</pre> : null}
        <table className="table" style={{ marginTop: 12 }}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Event</th>
              <th>Enabled</th>
            </tr>
          </thead>
          <tbody>
            {alerts.map((alert) => (
              <tr key={alert.id}>
                <td>{alert.name}</td>
                <td>{alert.type}</td>
                <td>{alert.eventName}</td>
                <td>{alert.enabled ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
