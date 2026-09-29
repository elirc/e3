# `app/api/feature_flags/evaluate/route.ts`

## What This File Is For

This file handles feature flag evaluation requests. It is an API route that bridges flag rule logic and evaluation logging.

## Why This File Matters

This file teaches a subtle but common pattern:

- perform a read-like computation
- then record that the computation happened

That means the route is not purely a query endpoint even though it returns evaluation data.

## Key Exports / Main Units

- `GET(request)`: evaluates a flag for a given project, key, and user id, then records the evaluation.

## How It Works

The route:

1. requires a signed-in user
2. reads `projectId`, `key`, and `user_id` from query params
3. requires Viewer access to the project
4. loads the matching flag and person record
5. if the flag is missing, returns a safe “not found/control” response
6. otherwise calls `evaluateFlag(...)`
7. writes a `FeatureFlagEvaluation` record
8. returns the evaluation result

The route is intentionally thin, but the write-after-read behavior is worth noticing.

## How It Connects To Other Files

- Delegates rollout logic to `lib/server/feature-flags.ts`.
- Uses `lib/server/rbac.ts` for project authorization.
- Persists evaluation history through `lib/server/store.ts`.

## Important Design Choices

- Missing flags return a normal control response instead of an error. That is often friendlier for callers.
- Evaluation history is recorded even though the route’s main job is to answer a question.
- Person context is optional in evaluation, which allows the route to respond even if the identity record does not exist yet.

## Things A Junior Dev Should Notice

- Query parameter names are part of the public contract here.
- Authorization happens before the route reads or records project-specific data.
- Logging an evaluation can matter for later analysis, auditing, or experiment summaries.

## Code Review Lens

- Are missing params handled with the right kind of error?
- Is access checked early enough?
- Could this route log evaluations that do not correspond to a real usable flag?
- If evaluation semantics change, is the logging payload still correct?

## Common Change Scenarios

- Supporting public SDK evaluation by token: inspect auth model, project token lookup, and logging behavior.
- Adding more context to evaluation records: inspect `FeatureFlagEvaluation` and any downstream consumers.
- Returning richer metadata such as matched condition: inspect both evaluator return shape and client expectations.

## Suggested Exercises

- Explain why this route can be thought of as both a read and a write.
- Identify one reason a missing flag returns `control` rather than a 404 error.
- Propose a test for evaluating a flag when no person record exists.

## Observed Facts vs Inference

### Observed from code

- The route requires a signed-in user and project access.
- It records every successful evaluation in `featureFlagEvaluations`.

### Inference / likely intent

- The route is aiming for a product-analytics-friendly feature flag workflow where evaluation history is part of the value, not an afterthought.
