# `app/api/alerts/route.ts`

## What This File Is For

This file is the API surface for alerts. It supports listing, creating, enabling/disabling, and running checks.

## Why This File Matters

It is a good file for learning how one route module can expose multiple related operations while still delegating the real work elsewhere.

It also shows role-sensitive operational behavior:

- viewers can inspect
- analysts can create and manage

## Key Exports / Main Units

- `GET(request)`: list alerts for a project.
- `POST(request)`: create an alert.
- `PATCH(request)`: enable or disable an alert.
- `PUT(request)`: run alert checks immediately.
- `schema`: validates alert creation payloads.

## How It Works

The route file groups related operations by HTTP verb:

- `GET` is read-only and requires Viewer access.
- `POST` creates configuration and requires Analyst access.
- `PATCH` updates enabled state and requires Analyst access.
- `PUT` triggers evaluation through `runAlertChecks()` and requires Analyst access.

This is a nice example of one domain area having multiple verbs with different semantics but shared authorization patterns.

## How It Connects To Other Files

- Uses `lib/server/alerts.ts` for actual alert evaluation.
- Uses `lib/server/store.ts` for creation and patch persistence.
- Is indirectly called from the dashboard via `AlertsPanel`.

## Important Design Choices

- Grouping multiple alert operations into one route file keeps the feature surface easy to find.
- Running checks through `PUT` makes this route more like an operations control panel than a pure CRUD endpoint.
- The route does not attempt actual network delivery itself; that is abstracted behind the alerts service.

## Things A Junior Dev Should Notice

- Different verbs in one route file can still map to very different product actions.
- The `PATCH` route trusts a loosely parsed body more than the creation path does. That is something a reviewer should notice.
- Alert checks are a side-effecting operation even though they also return useful data.

## Code Review Lens

- Are the role requirements right for each verb?
- Is request validation equally strong across verbs?
- Could running checks repeatedly create operational noise?
- Does the route expose too much feature behavior instead of delegating it?

## Common Change Scenarios

- Adding test-webhook delivery: inspect both route semantics and `lib/server/alerts.ts`.
- Tightening alert-update validation: inspect `PATCH` and how the UI calls it.
- Splitting run-checks into a different endpoint: inspect client code and operational semantics.

## Suggested Exercises

- Compare the validation quality of `POST` versus `PATCH` in this file.
- Explain why `PUT` is not just another CRUD update here.
- Identify one reason alert checks should stay behind Analyst-level access.

## Observed Facts vs Inference

### Observed from code

- This route file handles four HTTP verbs.
- Only creation uses a detailed `zod` schema in this file.

### Inference / likely intent

- The route grew around the alert feature as an operational hub, which is why it mixes CRUD-like and action-like verbs.
