# `app/dashboard/page.tsx`

## What This File Is For

This file renders the main dashboard overview page. It is a server-rendered page-level composition file.

## Why This File Matters

This is the clearest place to see how the app turns backend state into a meaningful operator view.

It teaches:

- server-side data fetching for page composition
- summary-oriented page design
- how product setup, recent activity, and operational controls come together

## Key Exports / Main Units

- default export `DashboardHomePage()`: loads user context, loads a project snapshot, and renders overview sections plus the alerts panel.

## How It Works

The page:

1. loads the signed-in user
2. gets the user’s first project
3. calls `getProjectSnapshot(project.id)`
4. renders summary cards, recent events, ingest setup information, and `AlertsPanel`

The important concept here is that the page itself does not compute stats. It uses an aggregated server helper.

## How It Connects To Other Files

- Uses `lib/server/auth.ts` for user and project context.
- Uses `lib/server/dashboard.ts` for aggregate snapshot data.
- Renders `components/alerts-panel.tsx`, which later talks to alert APIs.

## Important Design Choices

- Server-side snapshot loading keeps the page simple and avoids client bootstrapping for basic summary data.
- The page mixes “read-only overview” with one interactive panel, which is a common practical layout choice.
- Showing the ingest example inline turns the dashboard into both control plane and onboarding aid.

## Things A Junior Dev Should Notice

- This page assumes the layout already enforced auth, but it still handles the `!user` case defensively.
- The ingest example references the project token directly from server-loaded state.
- Recent events, stats, and alerts all come from different underlying collections but are presented as one overview.

## Code Review Lens

- Is the page pulling too much logic into the UI layer?
- If the snapshot shape changes, do all rendered sections still make sense?
- Are sensitive values shown only where appropriate?
- Does adding more data here risk turning a lightweight page into an expensive one?

## Common Change Scenarios

- Adding more summary cards: inspect `lib/server/dashboard.ts` first.
- Changing the onboarding snippet: inspect ingest route expectations and setup documentation.
- Splitting overview and operations into separate pages: inspect alert UI placement and navigation.

## Suggested Exercises

- Trace where each number in the summary cards comes from.
- Explain why `getProjectSnapshot()` is a useful abstraction for this page.
- Identify one reason the page might become slow as the data set grows.

## Observed Facts vs Inference

### Observed from code

- The page shows stats, recent events, ingest setup info, and alerts UI.
- It reads a pre-aggregated snapshot helper rather than hand-assembling all queries locally.

### Inference / likely intent

- The overview page is meant to help a new user both inspect the product and understand how to start sending data.
