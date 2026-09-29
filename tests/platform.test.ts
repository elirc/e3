import { beforeEach, describe, expect, it } from "vitest";

import { runFunnelQuery, runRetentionQuery } from "@/lib/server/analytics";
import { createEmptyData, readData, replaceData } from "@/lib/server/store";
import { enqueueEvents, drainIngestionJobs, parseIngestPayload } from "@/lib/server/ingest";
import { evaluateFlag } from "@/lib/server/feature-flags";
import { createOrganizationAndProject } from "@/lib/server/bootstrap";
import { createUser } from "@/lib/server/auth";
import { nowIso } from "@/lib/server/clock";

beforeEach(async () => {
  await replaceData(createEmptyData());
});

describe("ingestion validation", () => {
  it("rejects invalid event payloads with typed schema errors", () => {
    expect(() => parseIngestPayload({ timestamp: new Date().toISOString() })).toThrowError(/validation failed/i);
  });

  it("accepts batch payloads", () => {
    const result = parseIngestPayload({
      batch: [
        {
          event: "pageview",
          distinct_id: "user_1",
          timestamp: new Date().toISOString(),
        },
      ],
    });

    expect(result).toHaveLength(1);
    expect(result[0]?.event).toBe("pageview");
  });
});

describe("analytics queries", () => {
  it("computes funnel order correctly", () => {
    const result = runFunnelQuery({
      events: [
        {
          id: "1",
          projectId: "p1",
          event: "signup",
          distinctId: "alpha",
          timestamp: "2026-03-01T00:00:00.000Z",
          properties: {},
          hotProperties: {},
          userProperties: {},
          rawEventId: "r1",
        },
        {
          id: "2",
          projectId: "p1",
          event: "purchase",
          distinctId: "alpha",
          timestamp: "2026-03-01T00:10:00.000Z",
          properties: {},
          hotProperties: {},
          userProperties: {},
          rawEventId: "r2",
        },
        {
          id: "3",
          projectId: "p1",
          event: "purchase",
          distinctId: "beta",
          timestamp: "2026-03-01T00:05:00.000Z",
          properties: {},
          hotProperties: {},
          userProperties: {},
          rawEventId: "r3",
        },
        {
          id: "4",
          projectId: "p1",
          event: "signup",
          distinctId: "beta",
          timestamp: "2026-03-01T00:20:00.000Z",
          properties: {},
          hotProperties: {},
          userProperties: {},
          rawEventId: "r4",
        },
      ],
      steps: ["signup", "purchase"],
      range: {
        from: "2026-03-01T00:00:00.000Z",
        to: "2026-03-02T00:00:00.000Z",
      },
      conversionWindowDays: 1,
    });

    expect(result[0]?.users).toBe(2);
    expect(result[1]?.users).toBe(1);
  });

  it("computes retention on requested day buckets", () => {
    const result = runRetentionQuery({
      events: [
        {
          id: "1",
          projectId: "p1",
          event: "signup",
          distinctId: "alpha",
          timestamp: "2026-03-01T00:00:00.000Z",
          properties: {},
          hotProperties: {},
          userProperties: {},
          rawEventId: "r1",
        },
        {
          id: "2",
          projectId: "p1",
          event: "active_session",
          distinctId: "alpha",
          timestamp: "2026-03-02T03:00:00.000Z",
          properties: {},
          hotProperties: {},
          userProperties: {},
          rawEventId: "r2",
        },
        {
          id: "3",
          projectId: "p1",
          event: "signup",
          distinctId: "beta",
          timestamp: "2026-03-01T00:00:00.000Z",
          properties: {},
          hotProperties: {},
          userProperties: {},
          rawEventId: "r3",
        },
      ],
      startEvent: "signup",
      returnEvent: "active_session",
      range: {
        from: "2026-03-01T00:00:00.000Z",
        to: "2026-03-10T00:00:00.000Z",
      },
      days: [1, 7],
    });

    expect(result.cohortSize).toBe(2);
    expect(result.days[0]?.retainedUsers).toBe(1);
    expect(result.days[1]?.retainedUsers).toBe(0);
  });
});

describe("feature flags", () => {
  it("evaluates flag rollout and returns a stable variant", () => {
    const evaluation = evaluateFlag({
      flag: {
        id: "flag_1",
        projectId: "p1",
        key: "checkout-redesign",
        name: "Checkout Redesign",
        active: true,
        createdAt: nowIso(),
        filters: [{ id: "cond_1", rolloutPercentage: 100 }],
        variants: [
          { id: "var_1", key: "control", name: "Control", rolloutPercentage: 50 },
          { id: "var_2", key: "variant", name: "Variant", rolloutPercentage: 50 },
        ],
      },
      distinctId: "user_123",
    });

    expect(evaluation.enabled).toBe(true);
    expect(["control", "variant"]).toContain(evaluation.variant);
  });
});

describe("identify merge behavior", () => {
  it("merges alias and canonical identifiers into one person", async () => {
    const user = await createUser({
      email: "owner@example.com",
      password: "password123",
      name: "Owner",
    });
    const bootstrap = await createOrganizationAndProject({
      ownerUserId: user.id,
      organizationName: "Demo Org",
      projectName: "Demo Project",
    });

    await enqueueEvents(bootstrap.project.id, [
      {
        event: "pageview",
        distinct_id: "anon_1",
        timestamp: "2026-03-01T00:00:00.000Z",
        properties: { browser: "Chrome" },
      },
      {
        event: "$identify",
        distinct_id: "anon_1",
        user_id: "user_1",
        timestamp: "2026-03-01T00:01:00.000Z",
        properties: { alias: "anon_1" },
        $set: { email: "user@example.com" },
      },
      {
        event: "purchase",
        user_id: "user_1",
        timestamp: "2026-03-01T00:02:00.000Z",
        properties: { value: 99 },
      },
    ]);

    await drainIngestionJobs();

    const data = await readData();
    const persons = data.persons.filter((entry) => entry.projectId === bootstrap.project.id);
    expect(persons).toHaveLength(1);
    expect(persons[0]?.identifiers).toContain("anon_1");
    expect(persons[0]?.identifiers).toContain("user_1");
  });
});
