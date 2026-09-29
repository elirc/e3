"use client";

import { useDeferredValue, useEffect, useState } from "react";

type EventItem = {
  id: string;
  event: string;
  distinctId: string;
  timestamp: string;
  properties: Record<string, unknown>;
};

export function EventsExplorer({ projectId }: { projectId: string }) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filter, setFilter] = useState("");
  const deferredFilter = useDeferredValue(filter);

  useEffect(() => {
    void (async () => {
      const response = await fetch(`/api/events?projectId=${projectId}&limit=100`);
      const result = await response.json();
      setEvents(result.data.items);
    })();
  }, [projectId]);

  const filtered = events.filter((event) => {
    if (!deferredFilter) return true;
    return (
      event.event.toLowerCase().includes(deferredFilter.toLowerCase()) ||
      event.distinctId.toLowerCase().includes(deferredFilter.toLowerCase())
    );
  });

  return (
    <div className="grid">
      <div className="card">
        <label className="field">
          <span className="label">Filter by event name or distinct ID</span>
          <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="checkout_started" />
        </label>
      </div>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Event</th>
              <th>User</th>
              <th>Timestamp</th>
              <th>Properties</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((event) => (
              <tr key={event.id}>
                <td>{event.event}</td>
                <td className="mono">{event.distinctId}</td>
                <td>{new Date(event.timestamp).toLocaleString()}</td>
                <td className="mono tiny">{JSON.stringify(event.properties)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
