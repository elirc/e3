import { readData } from "@/lib/server/store";

export async function getProjectSnapshot(projectId: string) {
  const data = await readData();
  const project = data.projects.find((entry) => entry.id === projectId) ?? null;
  const recentEvents = data.events
    .filter((entry) => entry.projectId === projectId)
    .sort((left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime())
    .slice(0, 20);

  const uniqueUsers = new Set(
    data.events.filter((entry) => entry.projectId === projectId).map((entry) => entry.distinctId),
  );

  return {
    project,
    stats: {
      events: data.events.filter((entry) => entry.projectId === projectId).length,
      persons: data.persons.filter((entry) => entry.projectId === projectId).length,
      uniqueUsers: uniqueUsers.size,
      flags: data.featureFlags.filter((entry) => entry.projectId === projectId).length,
      cohorts: data.cohorts.filter((entry) => entry.projectId === projectId).length,
      alerts: data.alerts.filter((entry) => entry.projectId === projectId).length,
    },
    recentEvents,
    featureFlags: data.featureFlags.filter((entry) => entry.projectId === projectId),
    cohorts: data.cohorts.filter((entry) => entry.projectId === projectId),
    alerts: data.alerts.filter((entry) => entry.projectId === projectId),
    tokens: data.apiTokens.filter((entry) => entry.projectId === projectId),
    insights: data.insights.filter((entry) => entry.projectId === projectId),
    experiments: data.experiments.filter((entry) => entry.projectId === projectId),
    deliveries: data.alertDeliveries.filter((entry) =>
      data.alerts.some((alert) => alert.projectId === projectId && alert.id === entry.alertId),
    ),
  };
}
