"use client";

import Link from "next/link";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";

const links = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/events", label: "Events Explorer" },
  { href: "/dashboard/insights", label: "Insights" },
  { href: "/dashboard/cohorts", label: "Cohorts" },
  { href: "/dashboard/feature-flags", label: "Feature Flags" },
  { href: "/dashboard/experiments", label: "Experiments" },
  { href: "/dashboard/settings", label: "Project Settings" },
] as const satisfies ReadonlyArray<{ href: Route; label: string }>;

export function DashboardNav({
  userName,
  projectName,
}: {
  userName: string;
  projectName: string;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="sidebar">
      <div className="pill" style={{ marginBottom: 16 }}>
        Signal Desk
      </div>
      <div style={{ marginBottom: 22 }}>
        <div style={{ fontWeight: 700 }}>{projectName}</div>
        <div className="muted tiny">Signed in as {userName}</div>
      </div>
      <nav>
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            style={
              pathname === link.href
                ? {
                    background: "rgba(83, 213, 167, 0.12)",
                    color: "var(--text)",
                    border: "1px solid rgba(83, 213, 167, 0.2)",
                  }
                : undefined
            }
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <button className="btn btn-secondary" style={{ marginTop: 16, width: "100%" }} onClick={logout} type="button">
        Sign Out
      </button>
    </aside>
  );
}
