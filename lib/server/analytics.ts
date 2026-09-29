import { ApiError } from "@/lib/server/errors";
import { EventRecord } from "@/lib/types";

interface TimeRange {
  from: string;
  to: string;
}

type Granularity = "hour" | "day" | "week";

function bucketFor(timestamp: string, granularity: Granularity) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, "invalid_timestamp", "Query contains an invalid timestamp.");
  }

  if (granularity === "hour") {
    date.setMinutes(0, 0, 0);
  } else if (granularity === "day") {
    date.setHours(0, 0, 0, 0);
  } else {
    const day = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() - day + 1);
    date.setUTCHours(0, 0, 0, 0);
  }

  return date.toISOString();
}

function inRange(events: EventRecord[], range: TimeRange) {
  const from = new Date(range.from).getTime();
  const to = new Date(range.to).getTime();
  return events.filter((event) => {
    const time = new Date(event.timestamp).getTime();
    return time >= from && time <= to;
  });
}

function matchesPropertyFilters(
  properties: Record<string, unknown>,
  filters?: Array<{ key: string; value: string | number | boolean }>,
) {
  if (!filters?.length) {
    return true;
  }

  return filters.every((filter) => properties[filter.key] === filter.value);
}

export function runTrendQuery(params: {
  events: EventRecord[];
  eventName: string;
  range: TimeRange;
  granularity: Granularity;
  propertyFilters?: Array<{ key: string; value: string | number | boolean }>;
  breakdownBy?: string;
}) {
  const filtered = inRange(params.events, params.range).filter(
    (event) =>
      event.event === params.eventName &&
      matchesPropertyFilters(event.properties, params.propertyFilters),
  );

  const buckets = new Map<string, { label: string; count: number; breakdown: string }>();

  filtered.forEach((event) => {
    const label = bucketFor(event.timestamp, params.granularity);
    const breakdownValue = params.breakdownBy ? String(event.properties[params.breakdownBy] ?? "all") : "all";
    const key = `${label}:${breakdownValue}`;
    const entry = buckets.get(key) ?? { label, count: 0, breakdown: breakdownValue };
    entry.count += 1;
    buckets.set(key, entry);
  });

  return Array.from(buckets.values()).sort((left, right) => left.label.localeCompare(right.label));
}

export function runFunnelQuery(params: {
  events: EventRecord[];
  steps: string[];
  range: TimeRange;
  conversionWindowDays: number;
}) {
  if (params.steps.length < 2) {
    throw new ApiError(400, "invalid_funnel", "Funnels require at least two ordered steps.");
  }

  const filtered = inRange(params.events, params.range).sort((left, right) => {
    return new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime();
  });

  const byUser = new Map<string, EventRecord[]>();
  filtered.forEach((event) => {
    const list = byUser.get(event.distinctId) ?? [];
    list.push(event);
    byUser.set(event.distinctId, list);
  });

  const windowMs = params.conversionWindowDays * 24 * 60 * 60 * 1000;
  const stepUsers = params.steps.map(() => new Set<string>());

  byUser.forEach((events, distinctId) => {
    let currentIndex = 0;
    let anchorTime = 0;

    for (const event of events) {
      if (event.event !== params.steps[currentIndex]) {
        continue;
      }

      const timestamp = new Date(event.timestamp).getTime();
      if (currentIndex === 0) {
        anchorTime = timestamp;
        stepUsers[currentIndex].add(distinctId);
        currentIndex += 1;
        continue;
      }

      if (timestamp - anchorTime <= windowMs) {
        stepUsers[currentIndex].add(distinctId);
        currentIndex += 1;
      }

      if (currentIndex >= params.steps.length) {
        break;
      }
    }
  });

  return params.steps.map((step, index) => ({
    step,
    users: stepUsers[index].size,
    dropOffFromPrevious: index === 0 ? 0 : stepUsers[index - 1].size - stepUsers[index].size,
    conversionRate:
      index === 0 || stepUsers[index - 1].size === 0
        ? 1
        : stepUsers[index].size / stepUsers[index - 1].size,
  }));
}

export function runRetentionQuery(params: {
  events: EventRecord[];
  startEvent: string;
  returnEvent: string;
  range: TimeRange;
  days: number[];
}) {
  const filtered = inRange(params.events, params.range).sort((left, right) => {
    return new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime();
  });
  const byUser = new Map<string, EventRecord[]>();

  filtered.forEach((event) => {
    const list = byUser.get(event.distinctId) ?? [];
    list.push(event);
    byUser.set(event.distinctId, list);
  });

  let cohortSize = 0;
  const retainedCounts = new Map<number, number>();
  params.days.forEach((day) => retainedCounts.set(day, 0));

  byUser.forEach((events) => {
    const firstStart = events.find((event) => event.event === params.startEvent);
    if (!firstStart) {
      return;
    }

    cohortSize += 1;
    const startTime = new Date(firstStart.timestamp).getTime();

    params.days.forEach((day) => {
      const min = startTime + day * 24 * 60 * 60 * 1000;
      const max = min + 24 * 60 * 60 * 1000;
      const retained = events.some((event) => {
        const time = new Date(event.timestamp).getTime();
        return event.event === params.returnEvent && time >= min && time < max;
      });

      if (retained) {
        retainedCounts.set(day, (retainedCounts.get(day) ?? 0) + 1);
      }
    });
  });

  return {
    cohortSize,
    days: params.days.map((day) => ({
      day,
      retainedUsers: retainedCounts.get(day) ?? 0,
      retentionRate: cohortSize === 0 ? 0 : (retainedCounts.get(day) ?? 0) / cohortSize,
    })),
  };
}

export function runPathsQuery(params: {
  events: EventRecord[];
  startEvent: string;
  range: TimeRange;
  depth: number;
}) {
  const filtered = inRange(params.events, params.range).sort((left, right) => {
    if (left.distinctId === right.distinctId) {
      return new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime();
    }
    return left.distinctId.localeCompare(right.distinctId);
  });

  const transitions = new Map<string, number>();
  const byUser = new Map<string, EventRecord[]>();
  filtered.forEach((event) => {
    const list = byUser.get(event.distinctId) ?? [];
    list.push(event);
    byUser.set(event.distinctId, list);
  });

  byUser.forEach((events) => {
    events.forEach((event, index) => {
      if (event.event !== params.startEvent) {
        return;
      }

      const path = [event.event];
      for (let cursor = index + 1; cursor < Math.min(events.length, index + 1 + params.depth); cursor += 1) {
        path.push(events[cursor].event);
        const key = path.join(" -> ");
        transitions.set(key, (transitions.get(key) ?? 0) + 1);
      }
    });
  });

  return Array.from(transitions.entries())
    .map(([path, count]) => ({ path, count }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 12);
}

export function paginateEvents(params: {
  events: EventRecord[];
  eventName?: string;
  distinctId?: string;
  cursor?: number;
  limit?: number;
}) {
  const filtered = params.events
    .filter((event) => (params.eventName ? event.event === params.eventName : true))
    .filter((event) => (params.distinctId ? event.distinctId === params.distinctId : true))
    .sort((left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime());

  const offset = params.cursor ?? 0;
  const limit = Math.min(params.limit ?? 25, 100);
  return {
    items: filtered.slice(offset, offset + limit),
    nextCursor: offset + limit < filtered.length ? offset + limit : null,
    total: filtered.length,
  };
}

export function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) {
    return "";
  }

  const headers = Object.keys(rows[0]);
  const lines = [
    headers.join(","),
    ...rows.map((row) =>
      headers
        .map((header) => JSON.stringify(row[header] ?? ""))
        .join(","),
    ),
  ];
  return lines.join("\n");
}
