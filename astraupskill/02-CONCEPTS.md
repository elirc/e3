# Identifier identity and erasure

A person record has canonicalDistinctId and identifiers; PersonAlias separately maps an alias to a canonical value. These are related but not interchangeable records. Deletion must resolve the person first, then build an erase set.

Events use distinctId; raw payloads may use distinct_id or user_id. The patch independently checks both fields against the set, scrubs contact properties, anonymizes event distinct IDs, and removes alias rows that could resolve back to the person.

This is project-scoped privacy behavior, not a claim about every derived table. The course distinguishes no-found safety, tenant boundaries, and audit accountability.

Source links: [privacy](../lib/server/privacy.ts), [ingest](../lib/server/ingest.ts), [runtime test](../tests/runtime-privacy-alias-delete.test.mjs), [loader](../tests/helpers/load-typescript.mjs), and [snapshot](snapshots/lib-server-privacy.ts.before). 

Concept prompt: contrast canonicalDistinctId, identifiers, and PersonAlias.alias, then explain which value raw payloads carry. 

The identifier set controls mutation scope; authorization remains the route layer's responsibility. Set membership prevents duplicate work, while filtering aliases avoids a later ingest operation mapping a deleted value back to an opted-out person.

The canonical value is explicitly included even when identifiers contains only an alias. Alias rows pointing to that canonical value contribute additional history identifiers. This is one project-local resolution step, not a general graph traversal. The existing audit intentionally retains the requested identifier, so anonymized event fields must not be described as total removal of identity.
