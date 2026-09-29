# Trace alias deletion

Trace user-1 input: find person, set user-1/device-7, match alias, map event-main and event-alias, map raw-alias, anonymize person, filter alias-1, append audit. Trace an unmatched id: no existing row matches, so only the audit is appended.

Mutation lab removes alias expansion: the mapped-only event in the expanded fixture stays identifiable and its assertion fails. Removing expansion would not fail the original device-7 fixture because that value was already in person.identifiers. Another mutation removes alias filtering; future ingest can still resolve device-7.

Use a table with input ID, erase set, event matches, raw matches, person result, alias result, audit result. Keep project mismatch as a separate row.

Source links: [privacy](../lib/server/privacy.ts), [ingest](../lib/server/ingest.ts), [runtime test](../tests/runtime-privacy-alias-delete.test.mjs), [loader](../tests/helpers/load-typescript.mjs), and [snapshot](snapshots/lib-server-privacy.ts.before). 

Trace prompt: record each collection after user-1 deletion and mark which rows remain intentionally unchanged. 

At the end of the trace, the audit is the one intentional new record. The person has optedOut and anonymous canonical data; alias mappings are gone; unrelated event and raw payload values remain readable by design.

Record these additional rows:

| Case | Relevant match | Expected result |
|---|---|---|
| Alias request | Person identifiers | Canonical and mapped history included |
| Mixed raw fields | user_id matches | Raw payload scrubbed |
| Other project | Project mismatch | Row preserved |
| Orphan history | Requested id only | Exact history scrubbed |

Track audit creation separately: repeated unmatched requests still create audit rows, so the whole operation is not a literal no-op.
