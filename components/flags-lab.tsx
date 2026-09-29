"use client";

import { useEffect, useState, useTransition } from "react";

type Flag = {
  id: string;
  key: string;
  active: boolean;
  variants: Array<{ key: string; rolloutPercentage: number }>;
};

export function FlagsLab({ projectId }: { projectId: string }) {
  const [flags, setFlags] = useState<Flag[]>([]);
  const [evaluation, setEvaluation] = useState<string>("");
  const [pending, startTransition] = useTransition();

  async function load() {
    const response = await fetch(`/api/feature_flags?projectId=${projectId}`);
    const result = await response.json();
    setFlags(result.data);
  }

  useEffect(() => {
    void load();
  }, [projectId]);

  async function create(formData: FormData) {
    startTransition(async () => {
      await fetch("/api/feature_flags", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          projectId,
          key: String(formData.get("key") || ""),
          name: String(formData.get("name") || ""),
          active: true,
          filters: [{ rolloutPercentage: 100 }],
          variants: [
            { key: "control", name: "Control", rolloutPercentage: 50 },
            { key: "variant-a", name: "Variant A", rolloutPercentage: 50 },
          ],
        }),
      });
      await load();
    });
  }

  async function evaluate(formData: FormData) {
    const key = String(formData.get("flagKey") || "");
    const userId = String(formData.get("userId") || "");
    const response = await fetch(
      `/api/feature_flags/evaluate?projectId=${projectId}&key=${encodeURIComponent(key)}&user_id=${encodeURIComponent(userId)}`,
    );
    const result = await response.json();
    setEvaluation(JSON.stringify(result.data, null, 2));
  }

  return (
    <div className="grid grid-2">
      <div className="card">
        <div className="kicker">Flags</div>
        <h3 style={{ marginTop: 6 }}>Create rollout rules and evaluate them live</h3>
        <form action={create} className="grid" style={{ marginTop: 18 }}>
          <label className="field">
            <span className="label">Flag key</span>
            <input name="key" defaultValue="checkout-redesign" />
          </label>
          <label className="field">
            <span className="label">Flag name</span>
            <input name="name" defaultValue="Checkout Redesign" />
          </label>
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? "Creating..." : "Create flag"}
          </button>
        </form>
      </div>
      <div className="card">
        <div className="kicker">Evaluate</div>
        <form action={evaluate} className="grid" style={{ marginTop: 18 }}>
          <label className="field">
            <span className="label">Flag key</span>
            <input name="flagKey" defaultValue={flags[0]?.key || "checkout-redesign"} />
          </label>
          <label className="field">
            <span className="label">User ID</span>
            <input name="userId" defaultValue="user_123" />
          </label>
          <button className="btn btn-secondary" type="submit">
            Evaluate flag
          </button>
        </form>
        {evaluation ? <pre className="mono tiny">{evaluation}</pre> : null}
        <table className="table" style={{ marginTop: 12 }}>
          <thead>
            <tr>
              <th>Key</th>
              <th>Status</th>
              <th>Variants</th>
            </tr>
          </thead>
          <tbody>
            {flags.map((flag) => (
              <tr key={flag.id}>
                <td>{flag.key}</td>
                <td>{flag.active ? "Active" : "Paused"}</td>
                <td className="mono tiny">
                  {flag.variants.map((variant) => `${variant.key}:${variant.rolloutPercentage}%`).join(", ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
