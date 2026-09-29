# `lib/server/ingest.ts`

## What This File Is For

This file implements the event ingestion pipeline. It is a core domain service and one of the most important files in the repo.

It handles:

- payload validation
- batching
- identity resolution
- dedupe
- group and session updates
- processed event creation
- queued/background execution
- cohort refresh side effects

## Why This File Matters

If you want to understand the system’s beating heart, start here. This file teaches several real engineering ideas at once:

- boundary validation
- durable write-first ingestion
- eventual consistency
- identity merging
- derived-state refresh

It is also the place where small mistakes can have system-wide effects.

## Key Exports / Main Units

- `parseIngestPayload(input)`: validates single-event or batch input.
- `drainIngestionJobs()`: processes queued ingest jobs.
- `enqueueEvents(projectId, batch)`: writes raw events and jobs, then schedules async processing.

Important internal units:

- `canonicalDistinctId(...)`
- `resolvePerson(...)`
- `handleIdentify(...)`
- `processQueuedEvent(rawEventId)`

## How It Works

The flow is intentionally two-stage.

### Stage 1: accept and queue

- `parseIngestPayload()` validates the inbound JSON shape with `zod`.
- `enqueueEvents()` stores each payload as an `eventsRaw` record and creates a `jobs` entry.
- The function schedules background work with `setTimeout(() => drainIngestionJobs(), 0)`.

This means the request can return before the full processing work is done.

### Stage 2: process queued events

`drainIngestionJobs()` repeatedly:

1. finds the next eligible queued ingest job
2. marks it processing
3. calls `processQueuedEvent`
4. marks it completed or reschedules it with backoff on failure

### What `processQueuedEvent()` does

This is the densest part of the file:

- load the raw event
- skip if already processed
- dedupe by `event_id`
- resolve the person record
- if the event is `$identify`, merge aliases/identifiers
- create group/session records if needed
- write the processed `EventRecord`
- refresh any cohorts in the same project

That last bullet matters because one event can affect more than just the events table.

## How It Connects To Other Files

- `app/api/ingest/route.ts` is the main entry point into this file.
- `lib/server/store.ts` provides persistence and the mutation lock.
- `lib/server/cohorts.ts` is called as a derived side effect during processing.
- `lib/types.ts` provides the contract between raw input and processed state.
- `tests/platform.test.ts` covers validation and alias/identify behavior.

## Important Design Choices

- Queue first, process later: better request latency and a more realistic ingestion shape.
- Keep raw events immutable-ish and processed events query-friendly: teaches write-side vs read-side separation.
- Use a simple in-process drain loop: easy to understand, but not distributed.
- Refresh cohorts inside ingestion: simple consistency model, though potentially expensive at scale.

## Things A Junior Dev Should Notice

- `distinctId` in processed events comes from person resolution, not blindly from the raw payload.
- Dedupe happens during processing, not when raw events are first stored.
- The `draining` flag only protects one process. It is not a global lock.
- `handleIdentify()` is not just an alias lookup. It may merge whole person records.

## Code Review Lens

- Does the change preserve raw-event durability?
- Could this create duplicate processed events or duplicate side effects?
- Does identity logic still keep one person record where it should?
- Are retries safe and idempotent enough?
- Is the cohort refresh behavior still correct and acceptably scoped?

## Common Change Scenarios

- Adding a new event field: inspect `parseIngestPayload`, `EventInput`, and processed event creation.
- Changing dedupe rules: inspect both `payload.event_id` handling and retry behavior.
- Changing identify semantics: inspect `resolvePerson`, `handleIdentify`, and test coverage immediately.
- Optimizing cohort updates: inspect `lib/server/cohorts.ts` and what assumptions dashboard reads make.

## Suggested Exercises

- Trace one `pageview` event from raw payload to `EventRecord`.
- Explain why the app stores raw events before processing them.
- Identify one place where a duplicate job run could still cause a subtle bug.
- Propose one extra test for out-of-order events or duplicate `$identify` calls.

## Observed Facts vs Inference

### Observed from code

- The file validates payloads, writes raw events, creates jobs, processes jobs, resolves people, and refreshes cohorts.
- Jobs retry by moving `runAfter` forward based on attempts.

### Inference / likely intent

- This file is modeling the shape of a production ingestion pipeline while remaining runnable without Redis or workers.
- Cohort refresh inside ingestion is likely a simplicity-first choice rather than a final scaling design.
