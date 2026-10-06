# Codebase Map

## What kind of application this is

This repository is a small full-stack product analytics application in the style of PostHog. It has:

- A Next.js app that serves both UI pages and API routes.
- Server-side domain modules that implement auth, ingestion, analytics, cohorts, flags, alerts, and privacy flows.
- A durable local JSON-backed store used as a stand-in for the database and job queue.
- A handful of client components that call the API and render operational UI.

The app is small enough to read end to end, but it already contains the kinds of boundaries junior developers see in larger systems: request validation, auth, authorization, background processing, business logic, persistence, and UI composition.

## Major architectural layers in this repo

### 1. App entry points

- `app/**/page.tsx`
- `app/api/**/route.ts`
- `app/ingest/route.ts`

These are the places where HTTP requests first enter the application, either as page requests or API requests.

### 2. UI composition

- `app/dashboard/**`
- `components/**`

These files compose server-rendered pages and client-side interactive components. They do not contain most of the business rules; they orchestrate presentation and user interaction.

### 3. Domain and service logic

- `lib/server/auth.ts`
- `lib/server/ingest.ts`
- `lib/server/analytics.ts`
- `lib/server/cohorts.ts`
- `lib/server/feature-flags.ts`
- `lib/server/privacy.ts`
- `lib/server/alerts.ts`
- `lib/server/bootstrap.ts`
- `lib/server/rbac.ts`

This is the most important layer for understanding behavior. Most route handlers are intentionally thin and delegate here.

### 4. Persistence and cross-cutting infrastructure

- `lib/server/store.ts`
- `lib/server/http.ts`
- `lib/server/errors.ts`
- `lib/server/ids.ts`
- `lib/server/clock.ts`
- `lib/types.ts`

These files provide shared contracts and low-level mechanics.

### 5. Verification

- `tests/platform.test.ts`: Vitest (`npm test`, needs an install). Covers event validation, funnel ordering, retention windows, flag evaluation, and identity merge.
- `tests/runtime-privacy-alias-delete.test.mjs` with `tests/helpers/load-typescript.mjs`: plain `node --experimental-vm-modules --test`, no install. Runs the real `lib/server/privacy.ts` against stubbed store, clock and ID modules.

No route handler is tested by either suite.

## Major runtime boundaries

This repo has several boundaries worth learning to notice:

### UI boundary

- Server-rendered pages in `app/dashboard/**`
- Client-side interactive components in `components/**`

The main teaching point is that some components can read server data directly, while client components must talk to the API over `fetch`.

### API boundary

- `app/api/**/route.ts`

These files convert HTTP input into typed application calls. They validate request payloads, call auth and RBAC helpers, then delegate to domain code.

### Domain boundary

- `lib/server/**`

This is where the application’s meaning lives. If you want to understand “what should happen,” spend time here.

### Persistence boundary

- `lib/server/store.ts`

Observed from code:

- The app writes to `.data/platform.json`.
- Writes are serialized through a simple in-process lock.
- Mutations are done through `mutateData`.

Inference / likely intent:

- This local store is a development-friendly substitute for a real database and queue system.
- The author is keeping the domain code separate enough that a future PostgreSQL + Redis implementation could replace the adapter.

### Async/background boundary

- `lib/server/ingest.ts`
- `lib/server/alerts.ts`

Observed from code:

- Ingestion adds jobs and schedules processing via `setTimeout`.
- Alert checks run separately from route creation logic.

Inference / likely intent:

- The app wants to model eventual consistency and asynchronous side effects without requiring external infrastructure.

## The most important directories and their responsibilities

### `app/`

Owns user-facing routes and API handlers. Think of this as the outer shell of the application.

### `app/api/`

Owns HTTP request handling for domain operations. These files are important because they show the canonical request flow:

1. parse input
2. authenticate
3. authorize
4. read or mutate data
5. return a standardized response

### `app/dashboard/`

Owns the protected application area. This is where server-side page composition happens and where the UI gets its initial shape.

### `components/`

Owns reusable UI pieces and client-side behavior. The most important component here is the insight workbench because it turns user input into analytics requests.

### `lib/server/`

Owns domain rules, business workflows, and data access helpers. This directory is the main teaching surface for backend judgment.

### `lib/`

Owns shared types. `lib/types.ts` defines the system vocabulary.

### `tests/`

Owns behavior-level tests. This directory shows which invariants the current codebase values enough to pin down.

## How data flows through the app

### Example flow: user registration

1. A browser submits data to `POST /api/auth/register`.
2. The route validates the payload with `zod`.
3. `lib/server/auth.ts` creates the user.
4. `lib/server/bootstrap.ts` creates the organization, project, API tokens, dashboard shell, and retention policy. The scoped API tokens and the retention policy are stored but never enforced: no route calls `getScopedProjectFromToken`, and nothing reads the policy.
5. `lib/server/auth.ts` creates a session and sets a signed cookie.
6. The dashboard later reads the session user and project context.

This is a good “happy path” flow to trace because it touches validation, persistence, session creation, and page protection.

### Example flow: event ingestion

1. A client sends an event to `POST /api/ingest` or `/ingest`.
2. The route checks payload size, parses schema, finds the project by token, and rate-limits the request.
3. `enqueueEvents` stores the raw event and adds an ingest job.
4. `drainIngestionJobs` processes queued jobs asynchronously.
5. `processQueuedEvent` resolves the person, handles `$identify`, updates sessions/groups, writes the processed event, and refreshes cohorts.

This is one of the best flows for learning architectural boundaries because it crosses request handling, durability, async work, identity logic, and derived state.

### Example flow: insight query

1. The user interacts with `components/insights-workbench.tsx`.
2. The component builds a request payload and calls a specific insights API route.
3. The route authenticates the user, checks project role, loads project events, and delegates to `lib/server/analytics.ts`.
4. The result is returned as JSON.
5. The component maps the result to chart rows and renders `ChartCard`.

### Example flow: privacy deletion

1. The user triggers a delete action from `components/settings-panel.tsx` (the `fetch` at line 34).
2. `app/api/privacy/delete/route.ts` requires a signed-in user and the `Admin` project role.
3. `lib/server/privacy.ts` builds one identifier set (the person's identifiers, its canonical ID, and matching alias rows). It then rewrites processed events, raw payloads and the person record, and removes the matching `personAliases` rows.
4. The app records an audit entry, even when nothing matched.

`userProperties` on events and `sessionsIndex` are not scrubbed. The `astraupskill/` course is built around this flow.

This flow matters because it mutates multiple representations of identity at once.

## Key concepts and invariants

### Raw events and processed events are different

Observed from code:

- `eventsRaw` stores the incoming payload.
- `events` stores a processed projection with normalized fields such as `distinctId`, `hotProperties`, and `rawEventId`.

Junior takeaway: when changing ingestion, ask whether the change belongs in raw storage, processed storage, or both.

### Person identity is merged, not just looked up

Observed from code:

- A person has a canonical distinct ID plus many identifiers.
- `$identify` can merge anonymous and known identifiers.

Junior takeaway: identity code is rarely just “find user by id.” It is about preserving history while converging on a better identifier.

### Authorization is project-scoped and role-based

Observed from code:

- Access checks depend on project membership through organization membership.
- Roles are ranked numerically in `lib/server/rbac.ts`.

Junior takeaway: “user is logged in” is not the same thing as “user is allowed to do this.”

### Some state is eventually consistent

Observed from code:

- Ingestion returns before queued jobs are processed.
- Cohort membership is refreshed as a derived side effect of event processing.

Junior takeaway: not every read immediately reflects the latest write.

### Validation happens at boundaries

Observed from code:

- Fourteen API routes call `schema.parse(...)` with `zod`, and ingestion uses `safeParse` (`lib/server/ingest.ts:36-46`).
- The privacy and exports routes coerce body fields with `String(...)` and use no schema.
- Core services assume a more trusted input shape once validation passes.

Junior takeaway: validate early, then keep domain code cleaner. Also check what a validation failure *returns*. `schema.parse` throws a `ZodError`, which is not an `ApiError`, so `fail()` in `lib/server/http.ts` turns bad client input into a 500 `internal_error` rather than a 400.

## Where a junior dev should be careful

- Do not change identity logic casually. Small changes can silently fork a person into two records or merge the wrong records together.
- Do not bypass `mutateData`. It is the codebase’s main write-safety mechanism.
- Be careful with authorization. Many route handlers look similar, which makes copy-paste permission mistakes easy.
- Be careful with time logic. Analytics and retention code depend on correct bucket boundaries and conversion windows.
- Be careful with “simple UI changes” that actually change request payload shape. The server contracts matter.

## Big picture risks / complexity hotspots

- `lib/server/ingest.ts` is the biggest backend hotspot because it mixes validation, dedupe, identity resolution, session/group updates, and cohort refresh.
- `lib/server/store.ts` is simple but important. It is a single-process lock, so it teaches useful discipline but would not be enough for a multi-instance production system.
- `lib/server/analytics.ts` looks straightforward, but time-based logic is where subtle correctness bugs hide.
- The route layer uses several `throw new Error(...)` paths in addition to typed `ApiError`s. That is fine for a small app, but it creates a review habit: check whether failure modes return the right status and message.
- Dashboard pages authenticate with `getSessionUser` but never call `requireProjectRole`. The settings page renders every API token value to any organization member.
- The dashboard currently picks the first project in context. That is simple, but it suggests future complexity around multi-project UX.
