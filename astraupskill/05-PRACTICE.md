# Practice identifier cases

Predict what happens for canonical user-1, alias device-7, unrelated other-user, and missing ID. For each, name event changes, raw changes, person state, aliases, and audit count.

Add a case where alias canonicalDistinctId is old but alias text is in the person identifiers. Add a case for same project versus another project. Explain why projectId must guard every mutation.

Exercises grade identity resolution, side-effect scope, no-found behavior, and audit preservation. The separate solutions chapter gives concrete expected states.

Source links: [privacy](../lib/server/privacy.ts), [ingest](../lib/server/ingest.ts), [runtime test](../tests/runtime-privacy-alias-delete.test.mjs), [loader](../tests/helpers/load-typescript.mjs), and [snapshot](snapshots/lib-server-privacy.ts.before). 

Practice prompt: add another project with the same alias and explain why projectId prevents cross-tenant scrubbing. 

A strong answer names the raw payload extraction rule, independent membership checks for payload.distinct_id and payload.user_id, and explains why short-circuit preference could miss a target. It also identifies alias removal as protection against future resolvePerson calls, not merely cleanup of a display table.

Score two points each for identifier discovery, mixed-field matching, project isolation, no-person behavior and evidence limits. Add an event with no matching person and explain why it still changes. Then inspect userProperties and sessionsIndex and write a separate follow-up inventory; the current tests do not certify their erasure.
