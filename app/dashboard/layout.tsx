import { redirect } from "next/navigation";

import { DashboardNav } from "@/components/dashboard-nav";
import { getSessionUser, getUserContext } from "@/lib/server/auth";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const context = await getUserContext(user.id);
  const project = context.projects[0];
  if (!project) {
    redirect("/register");
  }

  return (
    <div className="dashboard-layout">
      <DashboardNav userName={user.name} projectName={project.name} />
      <main className="content">{children}</main>
    </div>
  );
}
