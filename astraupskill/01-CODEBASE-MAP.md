# Map privacy CRUD

The export and delete routes call lib/server/privacy.ts after requireUser and requireProjectRole. deletePersonData enters mutateData, reads persons and personAliases, scrubs events and eventsRaw, anonymizes the matching person, removes alias mappings, and appends an audit.

ingest.ts explains why aliases matter: $identify stores aliases and merges identifiers into a person. A delete that considers only the requested value leaves historical alias events identifiable.

Trace the route-to-service-to-store call graph. The runtime test links directly to privacy.ts, the local loader, and the exact source snapshot.

Source links: [privacy](../lib/server/privacy.ts), [ingest](../lib/server/ingest.ts), [runtime test](../tests/runtime-privacy-alias-delete.test.mjs), [loader](../tests/helpers/load-typescript.mjs), and [snapshot](snapshots/lib-server-privacy.ts.before). 

Map prompt: identify which store collections each mutation touches and why ingest.ts makes personAliases part of the deletion path. 

The route layer supplies authorization, while privacy.ts owns the data mutation. store.ts serializes AppData through a temporary file and rename. The test deliberately stubs that boundary, so learners can reason about collection membership without claiming filesystem durability.

Read the [delete route](../app/api/privacy/delete/route.ts): it requires a user and Admin project role before calling the service. Ingest prefers user_id when resolving a canonical person, which makes a raw payload with both identifier fields an important regression case. The accepted deletion predicate checks either field independently.
