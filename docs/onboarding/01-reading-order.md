# Reading Order

This reading path is designed for a junior developer who wants quick leverage first, then depth.

The idea is:

1. learn the nouns
2. learn the outer shape
3. learn one full request flow
4. learn the trickiest domain logic
5. learn how the UI talks to the backend
6. learn what the tests consider important

## Stage 1: Learn the system vocabulary

### Read

- `lib/types.ts`
- `README.md`

### Why this comes first

Before reading behavior, you need the shared nouns: user, organization, project, person, event, cohort, feature flag, experiment, alert, job.

### What to learn

- Which entities are first-class in the system.
- Which entities are raw input versus derived state.
- Which parts of the domain seem central versus optional.

### Checkpoint

After this stage, you should understand:

- what the product does
- what data the app stores
- which concepts show up across many features

## Stage 2: Learn the architecture skeleton

### Read

- `lib/server/store.ts`
- `lib/server/auth.ts`
- `lib/server/rbac.ts`
- `app/dashboard/layout.tsx`

### Why this comes before business features

These files teach the app’s structural assumptions:

- how writes happen
- how a user becomes “logged in”
- how access is checked
- how the dashboard is protected

If you skip this stage, later feature files will feel like disconnected tricks.

### What to learn

- Where persistence boundaries are.
- How session cookies map back to user records.
- How project access is enforced.
- How server-rendered pages gate entry to the protected area.

### Checkpoint

After this stage, you should be able to explain:

- how a logged-in user is recognized
- why `mutateData` exists
- why routes still need authorization even when pages are protected

## Stage 3: Learn the “new account to working project” flow

### Read

- `app/api/auth/register/route.ts`
- `lib/server/bootstrap.ts`
- `app/dashboard/page.tsx`

### Why this stage matters

This is the shortest high-value end-to-end product flow in the app. It shows how the app creates real working state, not just UI.

### What to learn

- How payload validation happens at the route boundary.
- How one user action fans out into multiple records.
- How the dashboard consumes the resulting project state.

### Checkpoint

After this stage, you should understand:

- what gets created during onboarding
- why the app creates tokens, dashboards, and retention settings up front
- how server pages gather summary data

## Stage 4: Learn the most important backend flow: ingestion

### Read

- `app/api/ingest/route.ts`
- `lib/server/ingest.ts`

### Why this stage comes before analytics

Analytics correctness depends on ingestion correctness. If you do not understand how events become processed records, insight code will be misleading.

### What to learn

- How requests are validated and rate-limited.
- The difference between enqueuing and processing.
- How raw events become processed events.
- How person resolution, `$identify`, session tracking, and cohort refresh connect.

### Checkpoint

After this stage, you should be able to answer:

- why ingestion is async
- where dedupe happens
- how anonymous and known identities are merged
- what side effects event processing triggers

## Stage 5: Learn read-side logic and derived behavior

### Read

- `lib/server/analytics.ts`
- `app/api/insights/trends/route.ts`
- `components/insights-workbench.tsx`
- `lib/server/cohorts.ts`
- `app/api/cohorts/route.ts`

### Why this stage matters

This stage teaches how stored events become user-facing analysis and segmentation.

### What to learn

- How the app structures “thin route, thicker service.”
- How query code handles time ranges and aggregation.
- How the client chooses which endpoint to hit and maps results to chart UI.
- How cohort membership is derived from people plus events.

### Checkpoint

After this stage, you should understand:

- how a chart request moves from button click to backend computation to rendered UI
- why cohort membership is derived rather than directly edited
- where time-window bugs are likely to appear

## Stage 6: Learn control-plane features

### Read

- `lib/server/feature-flags.ts`
- `app/api/feature_flags/evaluate/route.ts`
- `lib/server/privacy.ts`
- `lib/server/alerts.ts`
- `app/api/alerts/route.ts`

### Why this comes after the read-side stage

Flags, privacy, and alerts make more sense once you understand the core data model and project authorization model.

### What to learn

- Stable rollout bucketing and rule matching.
- How evaluation is both a read and an audit-like write.
- How privacy deletion must update multiple representations of identity.
- How alert triggering is based on derived event counts and side effects.

### Checkpoint

After this stage, you should be able to explain:

- why flag evaluation needs stable hashing
- why privacy code is dangerous to edit without tracing all affected records
- why alerting code should make you think about idempotency and duplicate deliveries

## Stage 7: Learn what the tests are trying to protect

### Read

- `tests/platform.test.ts` (Vitest, needs `npm install`)
- `tests/runtime-privacy-alias-delete.test.mjs` and `tests/helpers/load-typescript.mjs` (runs with plain Node, no install)

### Why this comes last

The tests are more meaningful after you know the features. Now you can read them as documentation of invariants rather than just syntax.

### What to learn

- Which behaviors the codebase treats as most important.
- Which edge cases are already covered.
- Which obvious gaps are still untested.

### Checkpoint

After this stage, you should be able to identify:

- one protected invariant
- one missing test case
- one place where the implementation and test surface align well

## Suggested tracing exercises

### Exercise 1: Trace one event from request to stored records

Trace:

- `app/api/ingest/route.ts`
- `lib/server/ingest.ts`
- `lib/server/store.ts`

Questions:

- When does the event become durable?
- When does it become queryable?
- What additional state can this one event update?

### Exercise 2: Trace one chart query from UI to computation

Trace:

- `components/insights-workbench.tsx`
- `app/api/insights/trends/route.ts`
- `lib/server/analytics.ts`

Questions:

- Where is input shape decided?
- Where is permission enforced?
- Where are data assumptions made?

### Exercise 3: Trace one permission check through the stack

Trace:

- any route using `requireUser`
- any route using `requireProjectRole`
- `app/dashboard/layout.tsx`

Questions:

- What does page protection do?
- What does route protection do?
- Which one would still matter if the other failed?

### Exercise 4: Trace a privacy delete

Trace:

- the settings UI that triggers deletion
- `app/api/privacy/delete/route.ts`
- `lib/server/privacy.ts`

Questions:

- Which records are rewritten?
- Which records are merely marked?
- What would break if one representation were missed?

## A practical rule while reading

When a file feels “too simple,” ask whether it is simple because:

- it is a thin boundary over something important
- it is genuinely low-value boilerplate

In this codebase, several route files are simple on purpose. The learning value is often in what they call, not what they contain locally.
