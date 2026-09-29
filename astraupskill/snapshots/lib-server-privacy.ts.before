import { id } from "@/lib/server/ids";
import { nowIso } from "@/lib/server/clock";
import { mutateData, readData } from "@/lib/server/store";

export async function exportPersonData(projectId: string, distinctId: string) {
  const data = await readData();
  const person = data.persons.find(
    (entry) => entry.projectId === projectId && entry.identifiers.includes(distinctId),
  );
  const events = data.events.filter((entry) => entry.projectId === projectId && entry.distinctId === distinctId);
  return { person, events };
}

export async function deletePersonData(projectId: string, distinctId: string, actorUserId?: string) {
  await mutateData((data) => {
    data.events = data.events.map((event) => {
      if (event.projectId !== projectId || event.distinctId !== distinctId) {
        return event;
      }

      return {
        ...event,
        distinctId: `anon_${event.id}`,
        properties: {
          ...event.properties,
          email: undefined,
          phone: undefined,
        },
      };
    });

    data.eventsRaw = data.eventsRaw.map((raw) => {
      const payload = raw.payload;
      const incomingDistinctId = payload.distinct_id || payload.user_id;
      if (raw.projectId !== projectId || incomingDistinctId !== distinctId) {
        return raw;
      }

      return {
        ...raw,
        payload: {
          ...payload,
          distinct_id: `anon_${raw.id}`,
          user_id: undefined,
          $set: {
            ...payload.$set,
            email: null,
            phone: null,
          },
        },
      };
    });

    data.persons = data.persons.map((person) => {
      if (person.projectId !== projectId || !person.identifiers.includes(distinctId)) {
        return person;
      }

      return {
        ...person,
        canonicalDistinctId: `anon_${person.id}`,
        identifiers: [`anon_${person.id}`],
        properties: {
          ...person.properties,
          email: null,
          phone: null,
        },
        optedOut: true,
      };
    });

    data.audits.push({
      id: id(),
      projectId,
      actorUserId,
      action: "privacy.delete",
      metadata: { distinctId },
      createdAt: nowIso(),
    });
  });
}
