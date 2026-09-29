import { nowIso } from "@/lib/server/clock";
import { id } from "@/lib/server/ids";
import { mutateData, readData } from "@/lib/server/store";

export async function runAlertChecks(projectId: string) {
  const data = await readData();
  const alerts = data.alerts.filter((alert) => alert.projectId === projectId && alert.enabled);
  const results: Array<{ alertId: string; triggered: boolean }> = [];

  for (const alert of alerts) {
    const since = Date.now() - 24 * 60 * 60 * 1000;
    const recentCount = data.events.filter((event) => {
      return (
        event.projectId === projectId &&
        event.event === alert.eventName &&
        new Date(event.timestamp).getTime() >= since
      );
    }).length;

    const triggered =
      alert.type === "anomaly"
        ? recentCount >= alert.threshold
        : alert.type === "error_rate"
          ? recentCount >= alert.threshold
          : recentCount <= alert.threshold;

    if (triggered) {
      await mutateData((draft) => {
        const entry = draft.alerts.find((candidate) => candidate.id === alert.id);
        if (entry) {
          entry.lastTriggeredAt = nowIso();
        }

        draft.alertDeliveries.push({
          id: id(),
          alertId: alert.id,
          provider: alert.provider,
          target: alert.target,
          success: true,
          createdAt: nowIso(),
          responseSummary:
            alert.provider === "webhook"
              ? "Webhook delivery simulated successfully."
              : "Email notification queued successfully.",
        });
      });
    }

    results.push({ alertId: alert.id, triggered });
  }

  return results;
}
