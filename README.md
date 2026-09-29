# Signal Desk

Signal Desk is a PostHog-style product analytics MVP built with Next.js, React, TypeScript, and Node-style server modules.

## What it includes

- Email/password auth with org + project bootstrap.
- Async `POST /api/ingest` event ingestion with batching, validation, optional dedupe by `event_id`, and off-thread processing.
- Identity resolution with person records and `$identify` alias merging.
- Trends, funnels, retention, paths, events explorer, cohort evaluation, feature flags, experiments, alerts, and privacy export/delete workflows.
- Role-gated dashboard pages for events, insights, cohorts, flags, experiments, and project settings.
- CSV and PNG export from chart views.
- Tests covering ingestion validation, funnel logic, retention, flag evaluation, and identify merge behavior.

## Run it

```bash
npm install
npm run dev
```

Open `http://localhost:3000`, register a workspace, then use the tracking token shown in the dashboard with `POST /api/ingest`.

## Architecture notes

- The app follows the requested Next.js + API routes structure.
- Persistence is implemented as a durable JSON-backed store for a self-contained MVP that runs without external services in this workspace.
- The server modules are separated so the persistence and queue layers can be swapped for PostgreSQL + Redis/BullMQ in a production follow-up.
