# Review Checklists

Use these checklists as a practical review aid, not as a rigid ritual. The goal is to build judgment.

## Business logic / services

### What to look for

- Does the code preserve the core domain invariants?
- Are reads and writes happening through the right abstractions?
- Are derived values computed from the correct source of truth?

### Common failure modes

- Updating processed state but forgetting raw state, or vice versa.
- Adding new feature logic in routes instead of in domain modules.
- Accidentally changing identity semantics while “cleaning up” code.

### Good questions to ask

- What is the source of truth for this value?
- If this function runs twice, is the result still safe?
- What records must stay in sync after this change?

### Subtle bugs a junior dev might miss

- A change that updates `person.canonicalDistinctId` but not `identifiers`.
- A new cohort rule that uses current time in a way that makes tests flaky.
- A helper that mutates shared objects unexpectedly inside `mutateData`.

## API routes / controllers

### What to look for

- Is request input validated before use?
- Are auth and authorization both present where needed?
- Is the route thin, or is business logic leaking into it?

### Common failure modes

- Forgetting to call `requireProjectRole`.
- Returning a generic 500 when the error should be a client-facing 400 or 403.
- Parsing user input with loose coercion that changes meaning silently.

### Good questions to ask

- What happens if required query params are missing?
- Does this route enforce the correct minimum role?
- Is the response shape consistent with other routes?

### Subtle bugs a junior dev might miss

- Copy-pasting an Analyst-only route and forgetting to change the role for an Admin-only path.
- Adding a new request field on the client but forgetting to update the `zod` schema.
- Returning a partially successful result without making that explicit to the caller.

## Database schema and persistence logic

This repo uses a JSON-backed store, but these review questions apply to any persistence layer.

### What to look for

- Are writes atomic from the perspective of the app?
- Is there a clear boundary between reading and mutating data?
- Are multiple related records updated consistently?

### Common failure modes

- Writing directly without going through `mutateData`.
- Reading stale data, then making assumptions after another mutation may have happened.
- Forgetting to persist a derived structure such as jobs, memberships, or audits.

### Good questions to ask

- If the process crashes after half this function runs, what state is left behind?
- Does this change need an audit entry?
- Is this mutation safe if the function is called concurrently?

### Subtle bugs a junior dev might miss

- Doing expensive asynchronous work inside `mutateData` and holding the lock too long.
- Replacing an array entry in a way that drops fields unintentionally.
- Forgetting that a “delete” flow may really require anonymization across multiple collections.

## Frontend state and UI behavior

### What to look for

- Does the component treat the server as the source of truth when it should?
- Are pending, success, and error states handled clearly?
- Does the UI build request payloads that match route expectations?

### Common failure modes

- UI silently assuming a response shape that changed on the server.
- Using optimistic assumptions where the backend is actually eventually consistent.
- Showing stale data after a mutation because nothing reloads.

### Good questions to ask

- What happens if the request is slow?
- What happens if the request fails?
- Does the UI let the user send an obviously invalid payload?

### Subtle bugs a junior dev might miss

- Mapping chart rows incorrectly because one insight type returns a different shape.
- Hard-coding the wrong query endpoint when switching insight types.
- Forgetting that a server-rendered page may pick a different default project than the client expects.

## Async code / concurrency / race conditions

### What to look for

- Is there a clear boundary between “accepted” work and “finished” work?
- Could the same job run twice?
- Could two mutations interfere with each other?

### Common failure modes

- Assuming ingestion results are immediately visible in queries.
- Forgetting that retries can re-run logic unless dedupe exists.
- Mutating shared state outside the intended serialized path.

### Good questions to ask

- Is this operation idempotent?
- What prevents duplicate processing?
- What happens if two requests hit this path at the same time?

### Subtle bugs a junior dev might miss

- A retry path that increments attempts but also produces duplicate side effects.
- A guard like `draining` that works in one process but not across many processes.
- A set of writes that are consistent locally but would fail under distributed execution.

## Auth / permissions / security-sensitive paths

### What to look for

- Is user authentication required where it should be?
- Is project-level authorization enforced after authentication?
- Are secrets, tokens, and cookies handled carefully?

### Common failure modes

- Confusing “has session” with “has permission.”
- Forgetting to lower-case email comparisons consistently.
- Accidentally exposing admin-like behavior to Viewer or Engineer roles.

### Good questions to ask

- Who is allowed to call this?
- What is the narrowest role that should be allowed?
- Is there a token-based access path as well as a user-based access path?

### Subtle bugs a junior dev might miss

- A route that reads project data before checking access.
- A settings action that uses `projectId` from the client without verifying membership.
- A flag evaluation route that logs evaluations even for unauthorized callers if the check happens too late.

## Realtime or event-driven code

This repo has async/event-driven behavior rather than true realtime sockets.

### What to look for

- Does queued work update all the derived state it should?
- Are failures observable and retryable?
- Is the system clear about eventual consistency?

### Common failure modes

- Refreshing one derived structure but forgetting another.
- Swallowing errors and making the system appear successful.
- Running expensive recalculation too often.

### Good questions to ask

- Which side effects happen immediately, and which happen later?
- Is there a retry path?
- Does this design scale if event volume grows?

### Subtle bugs a junior dev might miss

- A cohort refresh triggered on every event when a narrower invalidation could work.
- Alert checks that produce repeated duplicate deliveries.
- A background process reading stale data because of when it snapshots state.

## Error handling and observability

### What to look for

- Are typed client errors distinguished from internal failures?
- Is the returned status code meaningful?
- Can a future engineer tell what went wrong?

### Common failure modes

- Throwing plain `Error` for user mistakes.
- Catching too broadly and losing useful context.
- Returning success while a meaningful part of the workflow actually failed later.

### Good questions to ask

- What error will the caller actually see?
- Should this failure be recoverable by the user?
- Is there enough information to debug the issue later?

### Subtle bugs a junior dev might miss

- A missing query param leading to a 500 instead of a 400.
- A mutation path that succeeds locally but fails to record the audit or delivery side effect.
- A UI that only checks `response.ok` and ignores the app-level `{ ok: false }` payload shape.

## Types, contracts, and validation

### What to look for

- Are the shared types still aligned with runtime behavior?
- Is validation happening at the boundary, not deep inside business logic?
- Are optional fields handled intentionally?

### Common failure modes

- Changing a type alias without updating validators.
- Assuming a field is present just because TypeScript says it might be.
- Adding a new enum-like value in one place but not all switch-like logic.

### Good questions to ask

- Where is the runtime validation for this field?
- What happens if this optional value is absent?
- Did we update both the input contract and the downstream consumers?

### Subtle bugs a junior dev might miss

- A new feature flag condition field that the evaluator ignores.
- A new event property that never makes it into hot properties because extraction logic is separate.
- A route schema that rejects a value shape the UI now sends.

## Tests and missing coverage

### What to look for

- Does the change touch an invariant that deserves a test?
- Are there tests for the tricky branch, not only the happy path?
- Do tests cover cross-file behavior, not just isolated helpers?

### Common failure modes

- Adding a new branch in identity or analytics code without tests.
- Testing only the route or only the helper when the interaction is the real risk.
- Missing regression coverage for time-window logic.

### Good questions to ask

- What existing test would fail if this change were wrong?
- What branch is easiest to break here?
- What edge case is not covered yet?

### Subtle bugs a junior dev might miss

- Funnel logic with out-of-order events.
- Retention windows around day boundaries.
- Privacy deletion leaving one identifier representation behind.
- Auth flows that work with a valid session but fail with expired or malformed cookies.
