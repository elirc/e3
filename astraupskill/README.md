# Privacy deletion course

This course follows deletePersonData in lib/server/privacy.ts. Its input is a project and a requested distinct ID. The important question is how one person's many identifiers are discovered before mutation.

The implemented boundary derives a Set from the matching person identifiers plus project aliases, then applies the same set to events, raw payloads, person anonymization, and alias removal. Unknown identifiers remain safe and still record the audit.

Read source map, then the worked change, runtime scenarios, and verification. The local test executes actual TypeScript with a mutation callback; it does not pretend an in-memory fixture is a database transaction.

Source links: [privacy](../lib/server/privacy.ts), [ingest](../lib/server/ingest.ts), [runtime test](../tests/runtime-privacy-alias-delete.test.mjs), [loader](../tests/helpers/load-typescript.mjs), and [snapshot](snapshots/lib-server-privacy.ts.before). 

Orientation prompt: explain why a browser reset cannot substitute for server-side identifier resolution; answer in terms of forged requests and project scope. 

A reviewer should finish by checking that canonical and alias events change together, unrelated project records remain untouched, and the audit metadata still records the requested ID and actor. This keeps the lesson grounded in the actual privacy contract rather than a generic deletion recipe.

This is a repair to the existing identifier scrubber, not a complete erasure implementation. It retains other properties, derived records and requested identifiers in audit metadata. Use this limitation as a senior review exercise: inventory every copy of identity before defining a broader deletion contract.
