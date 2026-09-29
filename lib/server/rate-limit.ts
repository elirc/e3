import { ApiError } from "@/lib/server/errors";

const windows = new Map<string, { count: number; resetsAt: number }>();

export function enforceProjectRateLimit(projectId: string, increment = 1, limit = 1200) {
  const key = `${projectId}:${Math.floor(Date.now() / 60000)}`;
  const active = windows.get(key);

  if (!active) {
    windows.set(key, { count: increment, resetsAt: Date.now() + 60_000 });
    return;
  }

  active.count += increment;
  if (active.count > limit) {
    throw new ApiError(429, "rate_limited", "Project ingest rate limit exceeded.", {
      retryAfterSeconds: Math.ceil((active.resetsAt - Date.now()) / 1000),
    });
  }
}
