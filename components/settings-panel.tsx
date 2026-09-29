"use client";

import { useState } from "react";

type Token = {
  id: string;
  label: string;
  token: string;
  scope: string;
};

export function SettingsPanel({
  projectId,
  projectName,
  token,
  apiTokens,
}: {
  projectId: string;
  projectName: string;
  token: string;
  apiTokens: Token[];
}) {
  const [exportData, setExportData] = useState<string>("");

  async function exportUser(formData: FormData) {
    const distinctId = String(formData.get("distinctId") || "");
    const response = await fetch(`/api/privacy/export?projectId=${projectId}&distinctId=${encodeURIComponent(distinctId)}`);
    const result = await response.json();
    setExportData(JSON.stringify(result.data, null, 2));
  }

  async function deleteUser(formData: FormData) {
    const distinctId = String(formData.get("deleteDistinctId") || "");
    await fetch("/api/privacy/delete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ projectId, distinctId }),
    });
    setExportData(`Deleted data for ${distinctId}`);
  }

  return (
    <div className="grid grid-2">
      <div className="card">
        <div className="kicker">Project</div>
        <h3 style={{ marginTop: 6 }}>{projectName}</h3>
        <p className="subcopy">Use the tracking token below with `POST /ingest` to start sending product events.</p>
        <pre className="mono tiny">{JSON.stringify({ projectId, trackingToken: token }, null, 2)}</pre>
        <h4>API Tokens</h4>
        <table className="table">
          <thead>
            <tr>
              <th>Label</th>
              <th>Scope</th>
              <th>Token</th>
            </tr>
          </thead>
          <tbody>
            {apiTokens.map((entry) => (
              <tr key={entry.id}>
                <td>{entry.label}</td>
                <td>{entry.scope}</td>
                <td className="mono tiny">{entry.token}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <div className="kicker">Privacy & Compliance</div>
        <form action={exportUser} className="grid" style={{ marginTop: 18 }}>
          <label className="field">
            <span className="label">Distinct ID to export</span>
            <input name="distinctId" defaultValue="user_123" />
          </label>
          <button className="btn btn-secondary" type="submit">
            Export person data
          </button>
        </form>
        <form action={deleteUser} className="grid" style={{ marginTop: 14 }}>
          <label className="field">
            <span className="label">Distinct ID to anonymize</span>
            <input name="deleteDistinctId" defaultValue="user_123" />
          </label>
          <button className="btn btn-danger" type="submit">
            Delete or anonymize
          </button>
        </form>
        {exportData ? <pre className="mono tiny">{exportData}</pre> : null}
      </div>
    </div>
  );
}
