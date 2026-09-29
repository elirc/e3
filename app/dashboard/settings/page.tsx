import { SettingsPanel } from "@/components/settings-panel";
import { getSessionUser, getUserContext } from "@/lib/server/auth";
import { getProjectSnapshot } from "@/lib/server/dashboard";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) {
    return null;
  }
  const context = await getUserContext(user.id);
  const project = context.projects[0];
  const snapshot = await getProjectSnapshot(project.id);

  return (
    <div className="grid">
      <section className="panel" style={{ padding: 28 }}>
        <div className="pill">Project Settings</div>
        <h1 style={{ marginBottom: 8 }}>Tokens, privacy operations, and export-ready project details.</h1>
        <p className="subcopy" style={{ marginTop: 0 }}>
          Org/project creation, token scopes, and privacy workflows are all wired end-to-end in the current build.
        </p>
      </section>
      <SettingsPanel
        projectId={project.id}
        projectName={project.name}
        token={project.token}
        apiTokens={snapshot.tokens}
      />
    </div>
  );
}
