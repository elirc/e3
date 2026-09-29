import { Cohort, CohortMembershipCache, CohortRule, EventRecord, Person } from "@/lib/types";
import { id } from "@/lib/server/ids";
import { nowIso } from "@/lib/server/clock";

function matchesRule(params: {
  rule: CohortRule;
  person: Person;
  events: EventRecord[];
}) {
  const { rule, person, events } = params;

  if (rule.type === "person_property" && rule.propertyKey) {
    return person.properties[rule.propertyKey] === rule.propertyValue;
  }

  if (rule.type === "event" && rule.eventName) {
    const cutoff = rule.withinDays
      ? Date.now() - rule.withinDays * 24 * 60 * 60 * 1000
      : Number.NEGATIVE_INFINITY;

    return events.some((event) => {
      const eventTime = new Date(event.timestamp).getTime();
      return event.event === rule.eventName && eventTime >= cutoff;
    });
  }

  return false;
}

export function evaluateCohort(params: {
  cohort: Cohort;
  persons: Person[];
  events: EventRecord[];
}) {
  const memberships: CohortMembershipCache[] = [];
  const byDistinctId = new Map<string, EventRecord[]>();

  params.events.forEach((event) => {
    const list = byDistinctId.get(event.distinctId) ?? [];
    list.push(event);
    byDistinctId.set(event.distinctId, list);
  });

  params.persons.forEach((person) => {
    const personEvents = person.identifiers.flatMap((identifier) => byDistinctId.get(identifier) ?? []);
    const matches = params.cohort.rules.every((rule) =>
      matchesRule({ rule, person, events: personEvents }),
    );

    if (matches) {
      memberships.push({
        id: id(),
        cohortId: params.cohort.id,
        personId: person.id,
        projectId: params.cohort.projectId,
        refreshedAt: nowIso(),
      });
    }
  });

  return memberships;
}
