# `lib/types.ts`

## What This File Is For

This file defines the shared domain vocabulary for the whole app. It is a type-contract file, not a behavior file.

It tells you what kinds of records the system stores and what shape important payloads and derived objects take.

## Why This File Matters

This is one of the highest-leverage files to read early because it teaches the nouns of the system:

- who the users are
- how organizations and projects are modeled
- how events become people, cohorts, flags, experiments, and alerts

It also teaches a broader concept: in a modern TypeScript app, shared types often act like a lightweight schema and architecture map.

## Key Exports / Main Units

- `Role`, `TokenScope`, `NotificationProvider`: small enums represented as string unions.
- Core auth/org types: `User`, `Organization`, `OrganizationMember`, `Project`, `ApiToken`, `Session`, `Invite`.
- Event and identity types: `EventInput`, `EventRaw`, `EventRecord`, `Person`, `PersonAlias`, `SessionRecord`, `Group`.
- Product-analysis types: `Insight`, `Cohort`, `CohortRule`, `CohortMembershipCache`, `FeatureFlag`, `FeatureFlagVariant`, `FeatureFlagEvaluation`.
- Operational types: `Experiment`, `Alert`, `AlertDelivery`, `AuditEntry`, `RetentionPolicy`, `Job`.
- `AppData`: the root persistence shape stored by the app.

## How It Works

The file is organized as a flat list of interfaces. There is no logic, but there is still structure:

- first the auth and organization model
- then event and identity records
- then analysis and control-plane records
- then operational records like alerts, audits, retention, and jobs
- finally `AppData`, which gathers all collections into one root object

One useful reading trick is to compare `EventInput`, `EventRaw`, and `EventRecord`:

- `EventInput` is the inbound payload shape
- `EventRaw` preserves what arrived
- `EventRecord` is the processed/queryable version

That is a recurring architecture pattern in analytics systems.

## How It Connects To Other Files

- Nearly every server module imports types from here.
- `lib/server/store.ts` uses `AppData` as the persistence contract.
- `lib/server/ingest.ts` relies on `EventInput`, `EventRaw`, `EventRecord`, `Person`, and related types.
- `lib/server/analytics.ts`, `lib/server/cohorts.ts`, and `lib/server/feature-flags.ts` depend on these shapes for their algorithms.

## Important Design Choices

- The app uses plain interfaces rather than a runtime schema library here. Runtime validation happens elsewhere, mostly in route handlers and ingestion parsing.
- Many entities include `createdAt` or timestamp fields as strings. That keeps the persisted data simple and JSON-friendly.
- `AppData` is denormalized enough to be convenient for a local JSON store while still preserving conceptual entity boundaries.

## Things A Junior Dev Should Notice

- Optional fields often signal “this entity can exist in more than one lifecycle state.”
- A `Person` has both `canonicalDistinctId` and `identifiers`. That is a clue that identity merging is important and non-trivial.
- `Job` exists even though there is no external queue. The type is teaching the intended architecture shape.

## Code Review Lens

- Are new types aligned with real runtime behavior?
- If a field becomes required here, did validation and persistence logic change too?
- If a new union value is added, did all the evaluators, routes, and UI branches update?

## Common Change Scenarios

- Adding a new property to `FeatureFlagCondition`: also inspect `lib/server/feature-flags.ts` and any routes that validate flag payloads.
- Adding a new event field: inspect `lib/server/ingest.ts` and any `zod` schemas for ingestion.
- Adding a new entity collection: inspect `AppData`, `lib/server/store.ts`, and any dashboard snapshot code.

## Suggested Exercises

- Compare `EventInput`, `EventRaw`, and `EventRecord` and explain why all three exist.
- Find one type that is persisted and one type that seems mostly derived.
- Propose one additional field for `AuditEntry` and list the files that would need changes.

## Observed Facts vs Inference

### Observed from code

- The app stores many entity collections inside a single `AppData` object.
- Events, people, cohorts, flags, alerts, and jobs are all first-class concepts.

### Inference / likely intent

- The type file is acting as a lightweight substitute for a formal database schema.
- The overall domain model is designed to resemble a production analytics platform, even though the persistence adapter is intentionally simple.
