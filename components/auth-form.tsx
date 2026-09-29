"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type Mode = "login" | "register";

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(formData: FormData) {
    setError(null);
    const payload =
      mode === "register"
        ? {
            email: String(formData.get("email") || ""),
            password: String(formData.get("password") || ""),
            name: String(formData.get("name") || ""),
            organizationName: String(formData.get("organizationName") || ""),
            projectName: String(formData.get("projectName") || ""),
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          }
        : {
            email: String(formData.get("email") || ""),
            password: String(formData.get("password") || ""),
          };

    startTransition(async () => {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();

      if (!response.ok || !result.ok) {
        setError(result.error?.message || "Request failed.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    });
  }

  return (
    <div className="panel" style={{ padding: 28, width: "min(560px, 100%)" }}>
      <div className="pill">{mode === "register" ? "Launch Workspace" : "Re-enter Workspace"}</div>
      <h1 style={{ marginBottom: 8 }}>{mode === "register" ? "Stand up your signal stack." : "Open the control room."}</h1>
      <p className="subcopy" style={{ marginTop: 0 }}>
        {mode === "register"
          ? "Create an org, get a project token, and start sending events right away."
          : "Log back in to explore funnels, flags, cohorts, and privacy workflows."}
      </p>
      <form action={handleSubmit} className="grid" style={{ marginTop: 22 }}>
        {mode === "register" ? (
          <>
            <label className="field">
              <span className="label">Name</span>
              <input name="name" placeholder="Avery Chen" required />
            </label>
            <label className="field">
              <span className="label">Organization</span>
              <input name="organizationName" placeholder="Northstar Labs" required />
            </label>
            <label className="field">
              <span className="label">Project</span>
              <input name="projectName" placeholder="Growth App" required />
            </label>
          </>
        ) : null}
        <label className="field">
          <span className="label">Email</span>
          <input name="email" type="email" placeholder="team@northstar.com" required />
        </label>
        <label className="field">
          <span className="label">Password</span>
          <input name="password" type="password" minLength={8} placeholder="At least 8 characters" required />
        </label>
        {error ? <div style={{ color: "var(--danger)" }}>{error}</div> : null}
        <button className="btn btn-primary" disabled={pending} type="submit">
          {pending ? "Working..." : mode === "register" ? "Create Workspace" : "Sign In"}
        </button>
      </form>
      <p className="muted tiny" style={{ marginTop: 20 }}>
        {mode === "register" ? (
          <>
            Already have an account? <Link href="/login">Sign in</Link>
          </>
        ) : (
          <>
            New here? <Link href="/register">Create an account</Link>
          </>
        )}
      </p>
    </div>
  );
}
