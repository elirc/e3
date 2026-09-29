# `components/insights-workbench.tsx`

## What This File Is For

This file is the main interactive analytics UI component. It is a client component.

It lets the user choose an insight type, submit a query, handle loading/errors, and render chart-friendly results.

## Why This File Matters

This is the best file for learning the client-side request flow in the app. It teaches:

- local UI state
- request construction
- endpoint selection
- result-shape mapping
- loading and error handling

It also shows how product vocabulary on the client lines up with server route contracts.

## Key Exports / Main Units

- `InsightsWorkbench({ projectId })`: the client component itself.

Important internal units:

- `kind` state for query mode
- `result` state for server data
- `mapRows()` for normalizing response shapes into chart rows
- `handleQuery(formData)` for building and sending the request

## How It Works

The component keeps a small amount of state:

- which insight kind is active
- the latest result payload
- whether a request is pending
- any error message

When the form submits:

1. it calculates a default time window
2. it builds a request payload based on the selected kind
3. it chooses the corresponding route path
4. it calls `fetch(...)`
5. it checks both HTTP success and app-level success
6. it stores either the error or the result

`mapRows()` is especially important. The backend returns different result shapes for different insight types, and this function normalizes them into a chart-friendly `{ label, value, detail? }` shape.

## How It Connects To Other Files

- Calls insights routes such as `app/api/insights/trends/route.ts`.
- Renders `components/chart-card.tsx`.
- Is mounted from `app/dashboard/insights/page.tsx`.

## Important Design Choices

- The component builds different payload shapes in one place, which keeps the UI easy to follow.
- `useTransition()` is used to mark request work as non-blocking UI state.
- Result normalization happens in the UI layer rather than forcing every backend route to return identical chart rows.

## Things A Junior Dev Should Notice

- The route path for trend is `trends`, while other kinds use their state key directly. Small naming mismatches like this are common integration hazards.
- The component checks both `response.ok` and `json.ok`. That is good because the server wraps failures in a JSON envelope.
- A lot of this component’s correctness depends on staying aligned with backend schemas.

## Code Review Lens

- Does the payload still match the route schema for each insight type?
- Are loading and error states preserved during refactors?
- If a new insight type is added, are both endpoint selection and row mapping updated?
- Are defaults sensible, or are they hiding product assumptions too deeply in the UI?

## Common Change Scenarios

- Adding a new query type: inspect the server route, service logic, payload builder, and `mapRows()`.
- Changing response shapes: inspect `ChartCard` inputs and all branches of `mapRows()`.
- Moving default date handling to the server: inspect route schemas and UI expectations.

## Suggested Exercises

- Trace a funnel request from this component to the backend and back.
- Identify one place where a server response shape change would break this UI silently.
- Propose one small refactor that could make adding new insight types safer.

## Observed Facts vs Inference

### Observed from code

- The component supports trend, funnel, retention, and paths modes.
- It builds different request payloads for different modes and normalizes results for chart rendering.

### Inference / likely intent

- This component is intentionally acting as a compact “query workbench,” not as a general-purpose charting framework.
