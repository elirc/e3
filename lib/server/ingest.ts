import { z } from "zod";

import { ApiError } from "@/lib/server/errors";
import { nowIso } from "@/lib/server/clock";
import { id } from "@/lib/server/ids";
import { mutateData, readData } from "@/lib/server/store";
import { evaluateCohort } from "@/lib/server/cohorts";
import { EventInput, EventRaw, EventRecord, Group, Person, PersonAlias, SessionRecord } from "@/lib/types";

const hotPropertyKeys = ["browser", "country", "plan", "source", "utm_source", "device"];

const eventSchema = z.object({
  event: z.string().min(1),
  distinct_id: z.string().optional(),
  user_id: z.string().optional(),
  timestamp: z.string().datetime(),
  properties: z.record(z.any()).optional(),
  $set: z.record(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
  team_id: z.string().optional(),
  project_token: z.string().optional(),
  event_id: z.string().optional(),
  session_id: z.string().optional(),
  group_type: z.string().optional(),
  group_key: z.string().optional(),
});

const batchSchema = z.object({
  batch: z.array(eventSchema).min(1).max(250).optional(),
}).partial();

export function parseIngestPayload(input: unknown) {
  if (typeof input !== "object" || !input) {
    throw new ApiError(400, "invalid_payload", "Expected a JSON object.");
  }

  const batchResult = batchSchema.safeParse(input);
  if (batchResult.success && batchResult.data.batch) {
    return batchResult.data.batch;
  }

  const single = eventSchema.safeParse(input);
  if (!single.success) {
    throw new ApiError(400, "invalid_event_schema", "Event schema validation failed.", single.error.flatten());
  }

  return [single.data];
}

function canonicalDistinctId(payload: EventInput) {
  return payload.user_id || payload.distinct_id || `anonymous_${id()}`;
}

function extractHotProperties(properties: Record<string, unknown>) {
  return Object.fromEntries(
    hotPropertyKeys
      .filter((key) => ["string", "number", "boolean"].includes(typeof properties[key]))
      .map((key) => [key, properties[key] as string | number | boolean]),
  );
}

function mergeIdentifiers(person: Person, nextIdentifier: string) {
  if (person.identifiers.includes(nextIdentifier)) {
    return person.identifiers;
  }
  return [...person.identifiers, nextIdentifier];
}

function resolvePerson(params: {
  persons: Person[];
  aliases: PersonAlias[];
  projectId: string;
  distinctId: string;
  $set?: Record<string, string | number | boolean | null>;
  sessionId?: string;
}) {
  const aliased = params.aliases.find(
    (entry) => entry.projectId === params.projectId && entry.alias === params.distinctId,
  );
  const canonical = aliased?.canonicalDistinctId ?? params.distinctId;
  const existing = params.persons.find(
    (person) =>
      person.projectId === params.projectId &&
      (person.canonicalDistinctId === canonical || person.identifiers.includes(canonical)),
  );

  if (existing) {
    existing.canonicalDistinctId = canonical;
    existing.identifiers = mergeIdentifiers(existing, params.distinctId);
    existing.properties = { ...existing.properties, ...params.$set };
    existing.lastSeenAt = nowIso();
    if (params.sessionId && !existing.sessionIds.includes(params.sessionId)) {
      existing.sessionIds.push(params.sessionId);
    }
    return existing;
  }

  const person: Person = {
    id: id(),
    projectId: params.projectId,
    canonicalDistinctId: canonical,
    identifiers: [params.distinctId],
    properties: params.$set ?? {},
    lastSeenAt: nowIso(),
    optedOut: false,
    createdAt: nowIso(),
    sessionIds: params.sessionId ? [params.sessionId] : [],
  };

  params.persons.push(person);
  return person;
}

function handleIdentify(params: {
  projectId: string;
  payload: EventInput;
  persons: Person[];
  aliases: PersonAlias[];
}) {
  const alias = params.payload.properties?.alias;
  const distinctId = canonicalDistinctId(params.payload);
  const aliasValue = typeof alias === "string" ? alias : params.payload.distinct_id;
  if (!aliasValue || aliasValue === distinctId) {
    return;
  }

  let canonicalPerson = params.persons.find(
    (person) => person.projectId === params.projectId && person.identifiers.includes(distinctId),
  );
  if (!canonicalPerson) {
    canonicalPerson = resolvePerson({
      persons: params.persons,
      aliases: params.aliases,
      projectId: params.projectId,
      distinctId,
      $set: params.payload.$set,
      sessionId: params.payload.session_id,
    });
  }

  const aliasPerson = params.persons.find(
    (person) => person.projectId === params.projectId && person.identifiers.includes(aliasValue),
  );
  if (aliasPerson && aliasPerson.id !== canonicalPerson.id) {
    canonicalPerson.identifiers = Array.from(new Set([...canonicalPerson.identifiers, ...aliasPerson.identifiers]));
    canonicalPerson.properties = { ...aliasPerson.properties, ...canonicalPerson.properties };
    canonicalPerson.sessionIds = Array.from(new Set([...canonicalPerson.sessionIds, ...aliasPerson.sessionIds]));
    params.persons.splice(params.persons.indexOf(aliasPerson), 1);
  }

  canonicalPerson.identifiers = Array.from(new Set([...canonicalPerson.identifiers, aliasValue]));
  params.aliases.push({
    id: id(),
    projectId: params.projectId,
    alias: aliasValue,
    canonicalDistinctId: canonicalPerson.canonicalDistinctId,
    createdAt: nowIso(),
  });
}

async function processQueuedEvent(rawEventId: string) {
  await mutateData((data) => {
    const rawEvent = data.eventsRaw.find((entry) => entry.id === rawEventId);
    if (!rawEvent || rawEvent.status === "processed") {
      return;
    }

    const payload = rawEvent.payload;
    const distinctId = canonicalDistinctId(payload);

    if (payload.event_id && data.events.some((event) => event.projectId === rawEvent.projectId && event.eventId === payload.event_id)) {
      rawEvent.status = "processed";
      return;
    }

    const person = resolvePerson({
      persons: data.persons,
      aliases: data.personAliases,
      projectId: rawEvent.projectId,
      distinctId,
      $set: payload.$set,
      sessionId: payload.session_id,
    });

    if (payload.event === "$identify") {
      handleIdentify({
        projectId: rawEvent.projectId,
        payload,
        persons: data.persons,
        aliases: data.personAliases,
      });
    }

    if (payload.group_type && payload.group_key) {
      const existingGroup = data.groups.find(
        (entry) =>
          entry.projectId === rawEvent.projectId &&
          entry.groupType === payload.group_type &&
          entry.groupKey === payload.group_key,
      );
      if (!existingGroup) {
        const group: Group = {
          id: id(),
          projectId: rawEvent.projectId,
          groupType: payload.group_type,
          groupKey: payload.group_key,
          properties: {},
          createdAt: nowIso(),
        };
        data.groups.push(group);
      }
    }

    if (payload.session_id) {
      let session = data.sessionsIndex.find((entry) => entry.id === payload.session_id);
      if (!session) {
        session = {
          id: payload.session_id,
          projectId: rawEvent.projectId,
          distinctId,
          startedAt: payload.timestamp,
          lastSeenAt: payload.timestamp,
        } satisfies SessionRecord;
        data.sessionsIndex.push(session);
      } else {
        session.lastSeenAt = payload.timestamp;
      }
    }

    const event: EventRecord = {
      id: id(),
      projectId: rawEvent.projectId,
      event: payload.event,
      distinctId: person.canonicalDistinctId,
      timestamp: payload.timestamp,
      properties: payload.properties ?? {},
      hotProperties: extractHotProperties(payload.properties ?? {}),
      userProperties: payload.$set ?? {},
      sessionId: payload.session_id,
      eventId: payload.event_id,
      groupType: payload.group_type,
      groupKey: payload.group_key,
      rawEventId: rawEvent.id,
    };

    data.events.push(event);
    rawEvent.status = "processed";

    data.cohorts.forEach((cohort) => {
      if (cohort.projectId !== rawEvent.projectId) {
        return;
      }

      const memberships = evaluateCohort({
        cohort,
        persons: data.persons.filter((personEntry) => personEntry.projectId === rawEvent.projectId),
        events: data.events.filter((eventEntry) => eventEntry.projectId === rawEvent.projectId),
      });

      data.cohortMembershipCache = data.cohortMembershipCache.filter((entry) => entry.cohortId !== cohort.id);
      data.cohortMembershipCache.push(...memberships);
      cohort.lastEvaluatedAt = nowIso();
    });
  });
}

let draining = false;

export async function drainIngestionJobs() {
  if (draining) {
    return;
  }
  draining = true;

  try {
    while (true) {
      const queued = (await readData()).jobs.find(
        (job) =>
          job.type === "ingest_event" &&
          job.status === "queued" &&
          new Date(job.runAfter).getTime() <= Date.now(),
      );

      if (!queued) {
        break;
      }

      await mutateData((data) => {
        const job = data.jobs.find((entry) => entry.id === queued.id);
        if (job) {
          job.status = "processing";
          job.attempts += 1;
        }
      });

      try {
        await processQueuedEvent(String(queued.payload.rawEventId));
        await mutateData((data) => {
          const job = data.jobs.find((entry) => entry.id === queued.id);
          if (job) {
            job.status = "completed";
          }
        });
      } catch (error) {
        await mutateData((data) => {
          const job = data.jobs.find((entry) => entry.id === queued.id);
          if (job) {
            job.status = "queued";
            job.lastError = error instanceof Error ? error.message : "Unknown error";
            job.runAfter = new Date(Date.now() + job.attempts * 1000).toISOString();
          }
        });
      }
    }
  } finally {
    draining = false;
  }
}

export async function enqueueEvents(projectId: string, batch: EventInput[]) {
  const rawEvents: EventRaw[] = batch.map((payload) => ({
    id: id(),
    projectId,
    receivedAt: nowIso(),
    payload,
    eventId: payload.event_id,
    status: "queued",
  }));

  await mutateData((data) => {
    data.eventsRaw.push(...rawEvents);
    rawEvents.forEach((rawEvent) => {
      data.jobs.push({
        id: id(),
        type: "ingest_event",
        status: "queued",
        payload: { rawEventId: rawEvent.id },
        attempts: 0,
        runAfter: nowIso(),
        createdAt: nowIso(),
      });
    });
  });

  setTimeout(() => {
    void drainIngestionJobs();
  }, 0);

  return rawEvents;
}
