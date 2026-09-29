# `lib/server/analytics.ts`

## What This File Is For

This file implements the main query logic for analytics reads. It is a domain computation service.

It contains the algorithms for:

- trends
- funnels
- retention
- paths
- event pagination
- CSV export formatting

## Why This File Matters

This file teaches how raw application data becomes a product-facing analytical view.

It is also a good study file for programming judgment because the code is not “complex” in syntax, but it is full of correctness-sensitive decisions around time, ordering, grouping, and counting.

## Key Exports / Main Units

- `runTrendQuery(...)`
- `runFunnelQuery(...)`
- `runRetentionQuery(...)`
- `runPathsQuery(...)`
- `paginateEvents(...)`
- `toCsv(...)`

Important internal helpers:

- `bucketFor(...)`
- `inRange(...)`
- `matchesPropertyFilters(...)`

## How It Works

The file follows a consistent pattern:

1. narrow the event set to a time range
2. optionally filter by event name or properties
3. group or sequence events depending on query type
4. return a UI-friendly result shape

### Trend queries

These bucket matching events into hour/day/week buckets, optionally with a breakdown dimension.

### Funnel queries

These sort by time, group by user, then walk events in order looking for step progression within a conversion window.

This is the kind of logic where incorrect ordering assumptions produce believable but wrong numbers.

### Retention queries

These find users with a start event, then check whether return events happened in specific day windows after that start.

### Paths queries

These track transitions after a start event and count top path sequences.

## How It Connects To Other Files

- Insights API routes call these functions directly.
- `components/insights-workbench.tsx` expects response shapes that come from here.
- `tests/platform.test.ts` covers funnel and retention behavior.

## Important Design Choices

- Compute directly from in-memory event arrays: very simple and transparent for this app size.
- Keep query code pure and mostly side-effect free.
- Return data already shaped for UI consumption instead of forcing UI-specific logic into route handlers.

## Things A Junior Dev Should Notice

- `bucketFor()` uses actual `Date` manipulation, not string slicing. That is safer but still easy to get subtly wrong.
- Funnel logic advances through ordered steps. If steps arrive out of order for a user, conversion counts can change dramatically.
- Retention counts use time windows relative to each user’s first matching start event, not calendar days globally.

## Code Review Lens

- Are time boundaries correct and well defined?
- Does the change preserve sorting assumptions?
- Are we counting users when we mean users, and events when we mean events?
- Does the returned shape still match what routes and UI expect?

## Common Change Scenarios

- Adding a new query type: inspect insights routes and client mapping logic in the workbench.
- Changing bucket semantics: inspect both the route contract and chart expectations.
- Adding more advanced property filtering: inspect `matchesPropertyFilters()` and route schemas.

## Suggested Exercises

- Explain why funnel logic groups by `distinctId` before counting.
- Identify one way time-zone handling could become more complex than it currently is.
- Propose a test for a funnel with repeated step events from the same user.

## Observed Facts vs Inference

### Observed from code

- Query functions operate over `EventRecord[]`.
- Funnel and retention logic both depend on sorted event order.
- CSV export is a simple header-plus-row serialization.

### Inference / likely intent

- The author favors readable algorithms over aggressive optimization because this code is meant to teach and run locally.
- If the system moved to large-scale storage, the query interfaces might stay similar while execution moved into SQL or a dedicated analytics engine.
