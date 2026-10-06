# Map the privacy path

## Call graph

```
components/settings-panel.tsx:27,34   (fetch export / delete)
  └─ app/api/privacy/export/route.ts   GET  → requireUser → requireProjectRole("Admin") → exportPersonData
  └─ app/api/privacy/delete/route.ts   POST → requireUser → requireProjectRole("Admin") → deletePersonData
        lib/server/auth.ts:146-152      requireUser: JWT cookie → session row → user
        lib/server/rbac.ts:12-28        requireProjectRole: project → org membership → role rank
        lib/server/privacy.ts:14-102    deletePersonData inside mutateData
              lib/server/store.ts:66-84 mutateData: in-process lock → readData → mutator → temp-file + rename
```

The routes own authentication and authorization. `privacy.ts` owns only the data rewrite and assumes its caller already checked the role. The service does not re-check anything. Calling `deletePersonData` from a new route without `requireProjectRole` would therefore be an authorization hole.

## What `deletePersonData` touches

| Collection | Lines | Effect |
|---|---|---|
| `persons` | privacy.ts:16-19, 69-85 | lookup by `identifiers.includes(distinctId)`, then anonymize + `optedOut: true` |
| `personAliases` | 20-27, 87-91 | read to expand the identifier set, then remove matching rows |
| `events` | 29-43 | `distinctId → anon_<event.id>`, `properties.email/phone → undefined` |
| `eventsRaw` | 45-67 | `distinct_id → anon_<raw.id>`, `user_id → undefined`, `$set.email/phone → null` |
| `audits` | 93-100 | always appends `privacy.delete` with `metadata.distinctId` = the requested ID |

Not touched: `events[].userProperties` (written by ingest at ingest.ts:237), `sessionsIndex[].distinctId` (ingest.ts:219), `cohortMembershipCache`, `featureFlagEvaluations`, `experimentAssignments`.

## Why `ingest.ts` is part of this map

Deletion has to undo what ingestion created, so read three spots in [lib/server/ingest.ts](../lib/server/ingest.ts):

- `canonicalDistinctId` (49-51) prefers `user_id` over `distinct_id`. A raw payload can carry both fields, which is why the delete predicate checks each one independently (privacy.ts:47-49).
- `resolvePerson` (68-111) follows an alias row to its canonical value and stores the processed event under `person.canonicalDistinctId` (ingest.ts:233). Processed events are therefore keyed by the canonical ID, not by whatever ID the client sent.
- `handleIdentify` (113-158) merges two persons and pushes a `personAliases` row (151-157). If deletion left that row behind, a later `$identify` or event using the alias would resolve back through it.

## Persistence

[lib/server/store.ts](../lib/server/store.ts) keeps the whole `AppData` object in `.data/platform.json`. `mutateData` chains writers on a module-level promise (`lock`, line 9) and writes through a fixed `platform.json.tmp` followed by `rename` (60-64). The lock is per process only. `readData` (54-58) takes no lock at all, so `requireProjectRole` reads a snapshot that can be stale by the time `deletePersonData` runs.

The runtime test replaces `store`, `ids` and `clock` with stubs, so no filesystem durability is exercised. See [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md).

Map question: name the store collections each branch mutates, and say which ingest function would re-link a deleted person if the alias filter at privacy.ts:87-91 were removed.
