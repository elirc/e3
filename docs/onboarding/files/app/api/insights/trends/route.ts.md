# `app/api/insights/trends/route.ts`

## What This File Is For

This file handles trend insight requests. It is a representative analytics API route.

## Why This File Matters

This is the clearest example of the repo’s read-side route pattern:

- validate request
- require authenticated user
- require project role
- load project data
- delegate to a pure-ish domain function

A junior developer who understands this file can usually navigate the other insight routes quickly.

## Key Exports / Main Units

- `POST(request)`: handles trend query requests.
- `schema`: validates project id, event name, time range, granularity, and optional filters.

## How It Works

The route:

1. authenticates with `requireUser()`
2. validates input with `zod`
3. authorizes with `requireProjectRole(..., "Analyst")`
4. reads project events from storage
5. calls `runTrendQuery(...)`
6. wraps the result with `ok(...)`

The route does not know how to bucket timestamps or aggregate counts. That logic stays in `lib/server/analytics.ts`.

## How It Connects To Other Files

- `components/insights-workbench.tsx` can call this route.
- `lib/server/analytics.ts` performs the actual trend computation.
- `lib/server/auth.ts`, `lib/server/rbac.ts`, and `lib/server/store.ts` provide the structural boundary checks.

## Important Design Choices

- Route-level role enforcement uses `Analyst`, which reveals product intent: viewing the dashboard is easier than running analytics mutations or advanced analysis.
- The route reads only the project’s events, not the whole store, before delegating.
- Validation and computation are intentionally separated.

## Things A Junior Dev Should Notice

- Even a read-only query still requires authorization.
- The route schema defines the public contract more concretely than TypeScript alone.
- Other insight routes likely follow the same structure with different service calls.

## Code Review Lens

- Is the route using the correct minimum role?
- Does the schema still match what the client sends?
- Is the route delegating enough, or is query logic leaking into it?
- If filter options expand, does the route still pass them safely and clearly?

## Common Change Scenarios

- Adding a new filter field: inspect route schema, analytics helpers, and workbench payload construction.
- Changing the role requirement: inspect product expectations and other insight routes for consistency.
- Supporting saved insights: inspect how request contracts might be reused elsewhere.

## Suggested Exercises

- Compare this route to another insight route and identify the shared pattern.
- Explain why a route like this should stay small.
- Propose one invalid request example and what response shape it should produce.

## Observed Facts vs Inference

### Observed from code

- Trend requests require an authenticated user with at least Analyst access to the project.
- The route validates time range strings as datetimes.

### Inference / likely intent

- This route is meant to be an easy-to-copy template for additional analytics endpoints.
