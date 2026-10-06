# Identity and erasure concepts

## Three different "IDs" for one person

Types live in [lib/types.ts](../lib/types.ts).

- **`Person.canonicalDistinctId`**: the single value that processed events are stored under. Ingest sets it at ingest.ts:87 and ingest.ts:100.
- **`Person.identifiers`**: every value the person has been seen with (canonical, anonymous device IDs, aliases). `mergeIdentifiers` (ingest.ts:61-66) and `handleIdentify` (ingest.ts:144, 150) grow it.
- **`PersonAlias` rows**: a separate table mapping `alias → canonicalDistinctId`. `resolvePerson` consults it first (ingest.ts:76-79).

These overlap without being interchangeable. A person can carry an alias in `identifiers` that also has an alias row. The runtime test's third case (test file line 74) also covers an alias row (`mapped-only`) whose value does *not* appear in `identifiers`. Deletion has to take the union of these sources.

## Building the erase set

```ts
// lib/server/privacy.ts:16-27
const person = data.persons.find(
  (entry) => entry.projectId === projectId && entry.identifiers.includes(distinctId),
);
const identifiers = new Set(person ? [...person.identifiers, person.canonicalDistinctId] : [distinctId]);
for (const alias of data.personAliases) {
  if (
    alias.projectId === projectId &&
    (identifiers.has(alias.alias) || alias.canonicalDistinctId === person?.canonicalDistinctId)
  ) {
    identifiers.add(alias.alias);
  }
}
```

There are three things to notice here:

1. The canonical value is added explicitly. After a merge, `identifiers` can contain only the alias, as in the test case at runtime-privacy-alias-delete.test.mjs:73.
2. The expansion is a **single pass**. It adds `alias.alias` and never `alias.canonicalDistinctId`. With no matching person, `person?.canonicalDistinctId` is `undefined`, so only rows whose alias equals the requested ID are collected. That is why the "missing person" test (test file lines 92-99) scrubs `device-7` history but leaves `user-1` history alone.
3. Every predicate also checks `projectId`. The same alias string in another project is a different person.

## Raw vs processed events

`eventsRaw[].payload` is what the client sent, so it can hold `distinct_id`, `user_id`, or both. `events[]` is the projection ingest wrote, and its `distinctId` is the canonical value (ingest.ts:233). The delete predicate for raw rows tests both fields independently:

```ts
// lib/server/privacy.ts:47-49
const matchesIdentifier =
  (payload.distinct_id !== undefined && identifiers.has(payload.distinct_id)) ||
  (payload.user_id !== undefined && identifiers.has(payload.user_id));
```

The old code collapsed the two fields with `payload.distinct_id || payload.user_id`, so `{distinct_id: "other-device", user_id: "user-1"}` was never matched.

## Anonymize, don't delete

Rows are rewritten rather than removed. `anon_<row id>` keeps event counts and funnels stable, while email and phone are blanked. Two caveats are easy to miss:

- Only the keys `email` and `phone` are scrubbed (privacy.ts:39-40, 62-63). The project's `redactionBlocklist` (bootstrap.ts:79) also lists `ssn`, but no code reads that blocklist anywhere.
- `events[].userProperties` holds a copy of `$set` (ingest.ts:237), and it is not scrubbed.

## Authorization lives elsewhere

`privacy.ts` performs no permission check. The routes require the `Admin` role through `requireProjectRole` (rbac.ts:12-28), which ranks `Viewer < Engineer < Analyst < Admin` (rbac.ts:5-10). An opted-out flag is set on the person (privacy.ts:83), but nothing reads `optedOut`: ingest never consults it, and a new event for `user-1` simply creates a fresh person (ingest.ts:97-110).
