# `lib/server/cohorts.ts`

## What This File Is For

This file computes cohort membership from people and events. It is a derived-state service.

## Why This File Matters

Cohorts are important because they are not a primitive user input. They are computed. This file teaches:

- how to derive state from multiple data sources
- how rule evaluation can be simple in code but still meaningful in product behavior
- how identity and event history combine in segmentation

## Key Exports / Main Units

- `evaluateCohort(...)`: computes a new membership list for a cohort.

Important internal helper:

- `matchesRule(...)`

## How It Works

The algorithm:

1. group all events by `distinctId`
2. for each person, gather events for all that person’s identifiers
3. evaluate every rule in the cohort
4. if all rules match, emit a `CohortMembershipCache` record

There are two supported rule kinds:

- `person_property`
- `event`

For event rules, `withinDays` is checked relative to `Date.now()`, not relative to a specific query timestamp.

## How It Connects To Other Files

- `app/api/cohorts/route.ts` uses this when creating cohorts.
- `lib/server/ingest.ts` uses it after processing an event to refresh affected cohorts.
- `lib/types.ts` defines the rule and membership shapes.

## Important Design Choices

- All rules are combined with `every(...)`, which means cohort rules behave like logical AND.
- Membership is cached as records rather than recomputed on every read, though refresh currently happens eagerly during ingest.
- The service accepts `persons` and `events` as inputs rather than reading data itself, which keeps it more testable and reusable.

## Things A Junior Dev Should Notice

- Person identity matters here. A cohort is evaluated over all identifiers linked to a person, not just one `distinctId`.
- Using `Date.now()` inside rule evaluation makes runtime behavior straightforward, but it can complicate deterministic testing.
- The cache output only stores membership, not why the person matched.

## Code Review Lens

- Are rule semantics still clear and consistent?
- If a new rule type is added, what is the default behavior for old cohorts?
- Could this change break identity-based grouping?
- Does a refresh path replace old memberships correctly, or append duplicates?

## Common Change Scenarios

- Adding OR logic or grouped rules: inspect both the data model and evaluation algorithm.
- Adding more rule types: inspect `CohortRule`, `matchesRule()`, and route validation.
- Changing refresh timing: inspect ingestion side effects and dashboard expectations.

## Suggested Exercises

- Explain why cohort membership is computed from `person.identifiers` rather than only `canonicalDistinctId`.
- Identify one risk of using `Date.now()` directly in segmentation logic.
- Propose a test for a cohort based on a person property and a recent event together.

## Observed Facts vs Inference

### Observed from code

- Cohort rules are evaluated with AND semantics.
- Membership cache records are rebuilt from person and event inputs.

### Inference / likely intent

- The current rule model is intentionally narrow so junior developers can understand the full cohort pipeline without a heavy query DSL.
- A larger version would likely need incremental refresh or more selective invalidation.
