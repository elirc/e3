# `lib/server/store.ts`

## What This File Is For

This file is the persistence adapter for the app. It is an infrastructure file.

Its job is to make application data durable on disk and to provide a controlled way to read and mutate that data.

## Why This File Matters

Many bugs in full-stack apps are really data-consistency bugs. This file teaches a foundational lesson:

- writes need a discipline
- even “simple local storage” needs coordination

If a junior developer understands this file, they will make better decisions in every write path.

## Key Exports / Main Units

- `createEmptyData()`: returns a new empty `AppData` object.
- `readData()`: reads and parses the persisted JSON file.
- `mutateData(mutator)`: serializes writes through a simple promise-based lock.
- `replaceData(nextData)`: bluntly replaces the whole store, mainly useful for tests and reset flows.

## How It Works

The file stores data in `.data/platform.json`.

Important steps:

1. `ensureDataFile()` creates the directory and file if they do not exist.
2. `readData()` reads the whole JSON blob into memory.
3. `mutateData()` waits for the previous mutation, reads fresh data, lets the caller mutate it, then writes the whole file back through a temp-file rename.

The temp-file rename is a small but meaningful choice. It reduces the chance of leaving a half-written file behind.

The `lock` variable is also important. It is not a database transaction. It is just an in-process queue for write access.

## How It Connects To Other Files

- Nearly every server module that writes state goes through `mutateData()`.
- Read-heavy helpers like `lib/server/dashboard.ts` and `lib/server/auth.ts` use `readData()`.
- `tests/platform.test.ts` uses `createEmptyData()` and `replaceData()` to reset state between tests.

## Important Design Choices

- Whole-store JSON persistence: simple and easy to reason about for a demo-sized app, but not intended for large scale.
- Serialized writes via promise chaining: enough for one process, but not a distributed lock.
- “Mutate a loaded object, then write it back” keeps write call sites simple at the cost of scalability.

## Things A Junior Dev Should Notice

- This file is the main guardrail against ad hoc writes. Bypassing it would be a serious design smell.
- `mutateData()` should not become a dumping ground for long-running async work. Holding the write lock for too long can create weird bottlenecks.
- `readData()` returns plain objects. There is no ORM and no hidden behavior.

## Code Review Lens

- Did the change preserve atomicity from the app’s point of view?
- Is the new mutation happening inside `mutateData()`?
- Is the code doing more work than necessary while holding the lock?
- Could the new pattern cause stale reads or dropped fields?

## Common Change Scenarios

- Adding a new collection to `AppData`: also update `createEmptyData()`.
- Adding a new write-heavy feature: think carefully about how often it will call `mutateData()`.
- Refactoring persistence shape: inspect every server module that reads the affected collection.

## Suggested Exercises

- Explain why `replaceData()` is safe enough for tests but risky as a normal application primitive.
- Find one server module that only reads and one that both reads and writes.
- Propose how this file would need to change if the app ran in multiple server instances.

## Observed Facts vs Inference

### Observed from code

- Data lives in a JSON file under `.data/`.
- Mutations are serialized by a single in-process lock.
- Writes use a temp file followed by rename.

### Inference / likely intent

- The file is intentionally shaped like an adapter so the rest of the app does not depend on JSON-specific details.
- The author is optimizing for a runnable MVP while still teaching durable write discipline.
