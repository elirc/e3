# `app/api/ingest/route.ts`

## What This File Is For

This file is the main HTTP entry point for event ingestion. It is an API route at an architectural boundary.

## Why This File Matters

It shows how the app protects an important public-ish endpoint:

- input size limits
- schema validation
- token-based project lookup
- rate limiting
- async queue handoff

If `lib/server/ingest.ts` is the engine room, this file is the loading dock.

## Key Exports / Main Units

- `POST(request)`: validates and accepts ingestion requests, then enqueues events for async processing.

## How It Works

The route:

1. checks `content-length`
2. parses JSON body
3. calls `parseIngestPayload()`
4. resolves the project token from header or body
5. finds the project through `getProjectByToken()`
6. applies project rate limiting
7. enqueues events
8. returns `202 Accepted` with queued raw-event ids

The `202` status matters. It tells the caller the request has been accepted, not fully processed.

## How It Connects To Other Files

- Delegates parsing and queue creation to `lib/server/ingest.ts`.
- Uses `lib/server/bootstrap.ts` to resolve project tokens.
- Uses `lib/server/rate-limit.ts` to guard the endpoint.
- Returns the standardized API envelope from `lib/server/http.ts`.

## Important Design Choices

- Allowing the token in either a header or the payload improves integration flexibility.
- Keeping the route thin makes it easier to audit boundary concerns separately from ingestion internals.
- Using `202` is a good signal that downstream consistency is eventual.

## Things A Junior Dev Should Notice

- This route does not require a signed-in user. The project token is the trust mechanism.
- The route stores the project token back into the queued events, which can simplify later processing.
- A payload can be valid JSON but still invalid event schema.

## Code Review Lens

- Are boundary checks happening before expensive or risky work?
- Is the project token resolution rule still clear and safe?
- Does the endpoint still return the right semantic status?
- If payload limits or batching rules change, are the downstream assumptions still valid?

## Common Change Scenarios

- Increasing payload limits: inspect memory and write amplification risks.
- Adding support for new SDK fields: inspect both the route and `lib/server/ingest.ts`.
- Changing authentication for ingest: inspect token generation, lookup, and client setup docs.

## Suggested Exercises

- Explain why this route returns `202` instead of `200`.
- Identify one edge case involving a missing or malformed project token.
- Trace how rate limiting fits into the request lifecycle.

## Observed Facts vs Inference

### Observed from code

- The route enforces a 1MB payload limit.
- It accepts project tokens from the `x-project-token` header or `project_token` body field.
- It returns queued ids after calling `enqueueEvents()`.

### Inference / likely intent

- The route is designed to feel like a production SDK endpoint even though the backend implementation is simplified.
