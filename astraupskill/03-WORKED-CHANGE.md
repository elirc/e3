# The worked privacy change

Compare the frozen [snapshot](snapshots/lib-server-privacy.ts.before) with [lib/server/privacy.ts](../lib/server/privacy.ts). Running `git diff --no-index astraupskill/snapshots/lib-server-privacy.ts.before lib/server/privacy.ts` shows three hunks.

## Before

```ts
// snapshot line 17: processed events
if (event.projectId !== projectId || event.distinctId !== distinctId) {
// snapshot lines 34-35: raw events
const incomingDistinctId = payload.distinct_id || payload.user_id;
if (raw.projectId !== projectId || incomingDistinctId !== distinctId) {
```

Take a person with identifiers `user-1` and `device-7`. Deleting `user-1` scrubbed only rows equal to `user-1`. The `device-7` events and raw payloads stayed readable, even though the person row (which matched through `identifiers.includes`) was anonymized and marked `optedOut`. The response said "deleted" while identifiable history remained. Alias rows were never removed, either.

## After: three changes

1. **Resolve first** (privacy.ts:16-27). Find the person and build an identifier `Set` from its identifiers, its canonical value and the matching alias rows. If no person matches, fall back to `[distinctId]`.
2. **Set membership everywhere** (privacy.ts:30, 47-50). Events use `identifiers.has(event.distinctId)`. Raw payloads test `distinct_id` and `user_id` independently, so a payload whose `user_id` matches is caught even when its `distinct_id` belongs to another device.
3. **Remove alias rows** (privacy.ts:87-91). A same-project alias is removed when it is in the set or points at the deleted person's canonical value. Without this step, `resolvePerson` (ingest.ts:76-79) could still map the alias to the old canonical ID.

The person rewrite (69-85) was not changed. It still matches on `person.identifiers.includes(distinctId)`, which uses the requested ID and not the set. Because step 1 used the same predicate, the same person is selected in both places.

## How the tests pin it

[tests/runtime-privacy-alias-delete.test.mjs](../tests/runtime-privacy-alias-delete.test.mjs) has four cases:

| Test (line) | What would fail if… |
|---|---|
| 37 deletion scrubs every identifier | events were still compared by equality (the `event-alias` row would keep `device-7`) |
| 50 unknown identifier | the service started throwing or writing rows for unmatched IDs |
| 71 alias discovers canonical-only and mapped-only | the alias-expansion loop (20-27) were removed (`mapped` row stays identifiable) or raw fields were collapsed again (`mixed` row missed) |
| 92 missing person scrubs orphan history | the fallback `[distinctId]` were dropped |

A subtle point: deleting the expansion loop would **not** fail the first test. There, `device-7` is already in `person.identifiers`, so the loop added nothing new. Only the `mapped-only` fixture in the third test exercises the loop. When you write a regression test, ask yourself which line it actually protects.

## What the change deliberately did not do

The change did not scrub `userProperties`, `sessionsIndex`, cohort caches or flag evaluations. It did not change `exportPersonData` (privacy.ts:5-12), which still matches events by exact `distinctId`, and it left the audit row holding the requested ID. Exercises 3 and 4 in [05-PRACTICE](05-PRACTICE.md) turn these limits into checks you can run.
