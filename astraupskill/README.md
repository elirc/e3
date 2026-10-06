# Privacy deletion course

This course follows `deletePersonData` in [lib/server/privacy.ts](../lib/server/privacy.ts) (lines 14-102). It takes a project ID, a requested distinct ID and the acting user. The central question is how the service finds *all* of one person's identifiers before it mutates anything, because ingest stores the same human under several values.

The repaired implementation builds one `Set` of identifiers (privacy.ts:19-27): the matching person's `identifiers` plus its `canonicalDistinctId`, expanded with every same-project alias row that is already in the set or points at that canonical value. That one set then drives four rewrites: processed events (29-43), raw payloads (45-67), alias removal (87-91), and an audit row (93-100). The person row itself is anonymized separately (69-85). A request that matches nothing still writes the audit row.

## What this is and is not

- It is a repair to the existing identifier scrubber. Before the repair, events and raw payloads were compared to the requested ID directly (see the [snapshot](snapshots/lib-server-privacy.ts.before), lines 17 and 34-35), so deleting `user-1` left the `device-7` history identifiable.
- It is not complete erasure. `userProperties` on processed events, `sessionsIndex.distinctId`, other free-form properties and the audit metadata (which stores the requested ID on purpose) are untouched. Exercise 4 proves two of these gaps against the code as it is.

## Reading order

1. [01-CODEBASE-MAP](01-CODEBASE-MAP.md): the route → service → store call graph, and why `ingest.ts` matters to deletion.
2. [02-CONCEPTS](02-CONCEPTS.md): canonical ID vs identifiers vs alias rows, raw vs processed events.
3. [03-WORKED-CHANGE](03-WORKED-CHANGE.md): the before/after diff explained line by line.
4. [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md): how the dependency-free VM loader runs real TypeScript, and the test gotchas it creates.
5. [05-PRACTICE](05-PRACTICE.md) → [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md): six runnable exercises, then a senior review of the wider codebase.
6. [07-TRACE-LAB](07-TRACE-LAB.md): hand-trace the fixture through every branch.
7. [VERIFICATION](VERIFICATION.md): what was executed, and what was never executed.

## Running things without installing anything

The focused privacy suite needs no `node_modules`:

```bash
node --experimental-vm-modules --test tests/runtime-privacy-alias-delete.test.mjs
```

It loads `lib/server/privacy.ts` through [tests/helpers/load-typescript.mjs](../tests/helpers/load-typescript.mjs), which strips types with Node's built-in `stripTypeScriptTypes` and links imports to explicit stubs. Node 22.6+ is required for `stripTypeScriptTypes`. The main Vitest suite ([tests/platform.test.ts](../tests/platform.test.ts), `npm test`) does need an install, because it imports `zod`, `jose`, `bcryptjs` and Next through the real modules.

Orientation question: why can't a browser "forget me" button replace server-side identifier resolution? Answer in terms of forged requests and project scope. The delete route at [app/api/privacy/delete/route.ts](../app/api/privacy/delete/route.ts) checks `requireUser` and then `requireProjectRole(..., "Admin")` (lines 8 and 12) before it calls the service.
