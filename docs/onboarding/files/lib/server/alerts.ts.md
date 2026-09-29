# `lib/server/alerts.ts`

## What This File Is For

This file runs alert checks and records alert deliveries. It is a domain side-effect service.

## Why This File Matters

It teaches a common pattern in operational code:

- derive a signal from stored data
- compare it against a threshold
- record the operational side effect

It is also a good example of where “small” code can still have important reliability implications.

## Key Exports / Main Units

- `runAlertChecks(projectId)`: evaluates enabled alerts for a project and records any triggered deliveries.

## How It Works

The function:

1. loads alerts for the project
2. narrows to enabled alerts
3. counts recent matching events in the last 24 hours
4. decides whether each alert triggers based on type and threshold
5. if triggered, updates `lastTriggeredAt` and appends an `AlertDelivery`
6. returns a summary array of which alerts triggered

The actual webhook/email sending is simulated by recording success messages, which keeps the operational boundary visible without external dependencies.

## How It Connects To Other Files

- `app/api/alerts/route.ts` calls this when the user triggers alert checks.
- `app/dashboard/page.tsx` renders `AlertsPanel`, which eventually calls the alerts API.
- `lib/server/store.ts` provides persistence.

## Important Design Choices

- Alert evaluation uses a fixed 24-hour lookback window.
- Deliveries are recorded as persisted artifacts, even though the external delivery itself is simulated.
- The threshold logic differs by alert type, which keeps intent explicit.

## Things A Junior Dev Should Notice

- `conversion_drop` currently means “recent count less than or equal to threshold,” which is a simplified version of a real conversion-drop concept.
- A second call can create another delivery if conditions still match. Think about idempotency when reviewing changes here.
- The function loads data once, then mutates inside the loop when triggered. That is fine here, but it is worth noticing.

## Code Review Lens

- Are trigger conditions semantically correct for the alert type?
- Could repeated runs spam duplicate deliveries?
- Is the time window definition clearly intended?
- If external delivery is added later, where would retries and failures live?

## Common Change Scenarios

- Adding a new alert type: inspect alert type unions, route validation, and trigger logic.
- Adding real webhook delivery: inspect error handling, retries, secrets, and duplicate-delivery behavior.
- Changing the lookback window: inspect product expectations and dashboard messaging.

## Suggested Exercises

- Explain why recording an `AlertDelivery` is useful even when delivery is simulated.
- Identify one way duplicate deliveries could happen.
- Propose a test case for a disabled alert that should not trigger even when counts match.

## Observed Facts vs Inference

### Observed from code

- Alert checks look at the last 24 hours of matching events.
- Triggered alerts produce persisted delivery records with success summaries.

### Inference / likely intent

- This file is a placeholder for a fuller alerting subsystem, but it already teaches the boundary between “detect” and “deliver.”
