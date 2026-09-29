# `tests/platform.test.ts`

## What This File Is For

This file contains the main automated tests for the app’s core behaviors. It is a verification file.

## Why This File Matters

A good test file tells you what the codebase is afraid of breaking. This one highlights:

- ingestion validation
- funnel ordering
- retention windows
- stable flag evaluation
- identity merge behavior

That is a strong clue about the system’s real invariants.

## Key Exports / Main Units

This file exports no runtime units. Its important units are test groups:

- `ingestion validation`
- `analytics queries`
- `feature flags`
- `identify merge behavior`

It also uses a key setup step:

- `beforeEach(...)` resets the data store to empty state

## How It Works

The tests mostly exercise domain functions directly rather than driving the full HTTP stack. That keeps them fast and focused.

Patterns worth noticing:

- reset persistence before each test with `replaceData(createEmptyData())`
- test pure computation helpers directly where possible
- use realistic mini-fixtures for event records
- test a multi-step end-to-end-ish identity flow by enqueuing events and draining jobs

The identify test is especially valuable because it covers behavior spanning several helpers and state mutations.

## How It Connects To Other Files

- Tests `lib/server/ingest.ts`, `lib/server/analytics.ts`, `lib/server/feature-flags.ts`, `lib/server/bootstrap.ts`, and `lib/server/auth.ts`.
- Uses `lib/server/store.ts` directly for isolation and state inspection.

## Important Design Choices

- Direct service testing keeps the tests focused on business rules rather than framework mechanics.
- Using realistic domain setup for the identity test gives more confidence than only unit-testing tiny helpers.
- The test file favors correctness hotspots over wide endpoint coverage.

## Things A Junior Dev Should Notice

- Not every important route is tested directly. The codebase is prioritizing domain invariants over route plumbing.
- The test coverage is meaningful but not exhaustive. Missing tests are still part of the learning surface.
- The ingest test covers both validation and background processing concepts.

## Code Review Lens

- If a PR changes any of these domains, should an existing test be updated or a new one added?
- Are there edge cases adjacent to the tested ones that remain uncovered?
- Does a refactor preserve the important invariants, or merely the current implementation shape?

## Common Change Scenarios

- Changing funnel semantics: update tests before or alongside implementation so intent stays explicit.
- Changing identify behavior: inspect this file immediately and add cases for repeated or conflicting aliases.
- Adding a new flag condition type: add tests that prove both matching and non-matching behavior.

## Suggested Exercises

- Identify one important code path that is still not tested.
- Write down one additional retention edge case worth adding.
- Explain why resetting the store between tests is important in this app.

## Observed Facts vs Inference

### Observed from code

- The file tests validation, analytics helpers, flag evaluation, and identify merge behavior.
- Tests interact directly with store helpers and domain functions.

### Inference / likely intent

- The author is using tests as a behavior harness around the most error-prone logic rather than trying to maximize superficial coverage numbers.
