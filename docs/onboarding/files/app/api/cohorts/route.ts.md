# `app/api/cohorts/route.ts`

## What This File Is For

This file handles cohort listing and creation. It is an API route for a derived-state feature.

## Why This File Matters

It is a good study file because it shows two different concerns in one endpoint file:

- read existing derived state
- create new rules and compute initial derived state

It also demonstrates role distinctions: viewing cohorts is different from creating them.

## Key Exports / Main Units

- `GET(request)`: lists cohorts and membership cache for a project.
- `POST(request)`: creates a cohort and computes initial membership.
- `createSchema`: validates the creation payload.

## How It Works

`GET`:

- requires a signed-in user
- requires Viewer-or-better project access
- returns cohorts and cached memberships for the project

`POST`:

- requires a signed-in user
- validates the new cohort definition
- requires Analyst access
- creates a cohort record
- immediately computes membership using `evaluateCohort()`
- persists both cohort and memberships

This route is a good example of “write the configuration, then eagerly derive the cache.”

## How It Connects To Other Files

- Calls `lib/server/cohorts.ts` for the real rule evaluation.
- Uses `lib/server/rbac.ts` to distinguish read and write permissions.
- Depends on `lib/server/store.ts` to persist both configuration and derived cache data.

## Important Design Choices

- Rules are assigned ids on creation, even when the input omits them.
- Membership is cached immediately rather than deferred to a background worker.
- `GET` returns memberships too, which makes the route more useful to the UI but also couples it to cache shape.

## Things A Junior Dev Should Notice

- The creation path computes memberships inside the same mutation block. That keeps state aligned but could become expensive later.
- Viewer access is enough to inspect cohorts, but Analyst is required to define them. That is a meaningful product distinction.
- This route treats the cache as a first-class read artifact, not just an internal optimization.

## Code Review Lens

- Does the rule schema still match evaluator capabilities?
- Are read and write permissions correct?
- Could a change create duplicate or stale membership cache records?
- Is the route taking on too much logic that belongs in the service layer?

## Common Change Scenarios

- Adding new rule operators: inspect schema, `CohortRule`, and `evaluateCohort()`.
- Moving refresh to background jobs: inspect ingestion refresh behavior and UI assumptions about freshness.
- Returning summary counts instead of full memberships: inspect UI consumers and performance tradeoffs.

## Suggested Exercises

- Explain why cohort creation also computes membership immediately.
- Identify one downside of returning memberships directly from the list route.
- Propose a new cohort rule and list the files required to support it safely.

## Observed Facts vs Inference

### Observed from code

- `GET` returns both cohort definitions and cached memberships.
- `POST` creates a cohort, assigns rule ids, and evaluates membership immediately.

### Inference / likely intent

- The author wants the cohort feature to feel responsive and self-contained, even if eager cache computation is not the final scaling strategy.
